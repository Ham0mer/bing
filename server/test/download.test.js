const assert = require("node:assert/strict");
const { once } = require("node:events");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { Readable } = require("node:stream");
const { test, mock, after } = require("node:test");
const timers = require("node:timers/promises");
const axios = require("axios");
const { installConfig } = require("../config/config");
const { eventBus } = require("../model/eventBus");

// 隔离日志、数据库和图片处理，保留实际的下载流、文件操作和重试逻辑。
const root = fs.mkdtempSync(path.join(os.tmpdir(), "bing-test-"));
after(() => fs.rmSync(root, { recursive: true, force: true }));
installConfig.dir = path.join(root, "resources");
const logger = { info: mock.fn(), error: mock.fn() };
const operateDb = mock.fn();
const processImage = mock.fn();
require.cache[require.resolve("../model/log4js")] = { exports: { logger } };
require.cache[require.resolve("../model/conn")] = { exports: { operateDb } };
require.cache[require.resolve("../model/processImage")] = {
  exports: {
    processImageGrey: processImage,
    processImageResize: processImage,
    processImageGauss: processImage,
    getImageMainColor: () => ({}),
    getImageBase64: () => "base64",
  },
};
const { downloadImage, downloadImageSync } = require("../model/fileOperations");
const { runUpdate } = require("../model/update");

const url = "https://example.test/image.jpg";
const image = () => ({ data: Readable.from(["new", " image"]) });
const metadata = { data: { images: [{ url: "/hd.jpg", urlbase: "/image" }] } };

function setup(t, adapter) {
  const dir = fs.mkdtempSync(path.join(root, "download-"));
  t.mock.method(axios.defaults, "adapter", adapter);
  const delays = [];
  t.mock.method(timers, "setTimeout", async (ms) => delays.push(ms));
  const errors = [];
  const collect = (source) => errors.push(source);
  eventBus.on("on-error", collect);
  t.after(() => eventBus.off("on-error", collect));
  for (const fn of [logger.info, logger.error, operateDb, processImage]) {
    fn.mock.resetCalls();
  }
  return { dir, file: path.join(dir, "image.jpg"), errors, delays };
}

test("请求失败时拒绝 Promise，保留旧图片并只上报一次", async (t) => {
  const { file, errors } = setup(t, async () => {
    throw new Error("断网");
  });
  fs.writeFileSync(file, "old");
  await assert.rejects(downloadImageSync(url, file), /断网/);
  assert.equal(fs.readFileSync(file, "utf8"), "old");
  assert.deepEqual(errors, ["downloadImageSync"]);
});

test("HTTP 错误时关闭未交给管道的响应流", async (t) => {
  const body = Readable.from(["unavailable"]);
  const { dir, file } = setup(t, async () => {
    const error = new Error("HTTP 503");
    error.response = { data: body };
    throw error;
  });
  await assert.rejects(downloadImageSync(url, file), /HTTP 503/);
  assert.ok(body.destroyed);
  assert.deepEqual(fs.readdirSync(dir), []);
});

test("下载流中断时清理临时文件，恢复后才替换旧图片并记录成功", async (t) => {
  async function* interrupted() {
    yield "partial";
    throw new Error("下载中断");
  }
  let first = true;
  const { dir, file } = setup(t, async () => {
    if (!first) return image();
    first = false;
    return { data: Readable.from(interrupted()) };
  });
  fs.writeFileSync(file, "old");
  await assert.rejects(downloadImageSync(url, file), /下载中断/);
  assert.deepEqual(fs.readdirSync(dir), ["image.jpg"]);
  assert.equal(fs.readFileSync(file, "utf8"), "old");
  assert.equal(logger.info.mock.callCount(), 0);
  assert.equal(await downloadImageSync(url, file), true);
  assert.equal(fs.readFileSync(file, "utf8"), "new image");
  assert.equal(logger.info.mock.callCount(), 1);
});

test("后台下载写入失败时上报错误，不抛出未捕获的异常", async (t) => {
  const { dir } = setup(t, async () => image());
  const failure = once(eventBus, "on-error");
  downloadImage(url, path.join(dir, "missing", "image.jpg"));
  assert.deepEqual(await failure, ["downloadImage"]);
  assert.equal(logger.info.mock.callCount(), 0);
});

test("元数据和 UHD 下载先后失败，每轮只重试一次，成功后只处理和入库一次", async (t) => {
  let attempts = 0;
  const { delays } = setup(t, async (config) => {
    if (config.url.includes("HPImageArchive")) {
      if (++attempts === 1) throw new Error("请求失败");
      return metadata;
    }
    if (attempts === 2 && config.url.endsWith("_UHD.jpg")) {
      throw new Error("UHD 下载失败");
    }
    return image();
  });
  await runUpdate(100);
  assert.equal(attempts, 3);
  assert.deepEqual(delays, [100, 200]);
  assert.equal(processImage.mock.callCount(), 3);
  assert.equal(operateDb.mock.callCount(), 1);
  assert.equal(eventBus.listenerCount("on-error"), 1);
});

test("HD 下载持续失败，首次尝试后最多重试 10 次，不处理图片或写数据库", async (t) => {
  let attempts = 0;
  const { delays } = setup(t, async (config) => {
    if (config.url.includes("HPImageArchive")) return metadata;
    attempts++;
    throw new Error("下载失败");
  });
  await runUpdate(100);
  assert.equal(attempts, 11);
  assert.deepEqual(delays, Array.from({ length: 10 }, (_, i) => (i + 1) * 100));
  assert.equal(processImage.mock.callCount(), 0);
  assert.equal(operateDb.mock.callCount(), 0);
});
