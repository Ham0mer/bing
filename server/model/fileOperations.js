// 文件操作模块

// 导入模块
const { logger } = require("./log4js"); // 日志模块
const { eventBus } = require("./eventBus"); // 事件总线

// 原生模块
const fs = require("fs");
const path = require("path");
const { randomUUID } = require("node:crypto");
const { pipeline } = require("node:stream/promises");

// 第三方模块
const axios = require("axios");

// 创建目录
const createDirectory = async function (dir, recursive) {
  await fs.mkdir(dir, { recursive }, function (error) {
    if (error) {
      eventBus.emit("on-error", "createDirectory");
      logger.error("创建目录失败 " + error);
      return false;
    }
    logger.info("创建目录成功: " + dir);
  });
};

// 同步创建目录
const createDirectorySync = function (dir, recursive) {
  fs.mkdirSync(dir, { recursive });
};

/**
 * 删除指定目录下所有文件和目录
 * @param dir 指定目录
 */
 function delDirectory(dir) {
  let files = [];
  if (fs.existsSync(dir)) {
      files = fs.readdirSync(dir);
      files.forEach((file, index) => {
          let curPath = path.join(dir, file);
          var stat = fs.statSync(curPath);
          if (stat.isDirectory()) {
              delDirectory(curPath); //递归删除文件夹
          } else if (stat.isFile()) {
              fs.unlinkSync(curPath); //删除文件
          }
      });
      fs.rmdirSync(dir);
  }
}

/**
 * 删除指定路径下的所有空文件夹
 * @param {*} path
 */
function rmEmptyDir(path, level = 0) {
  let files = [];
  try {
    files = fs.readdirSync(path);
  } catch (e) {
    return; // 目标不存在或不是目录(如图片文件),直接跳过
  }
  if (files.length > 0) {
    let tempFile = 0;
    files.forEach((file) => {
      try {
        if (fs.statSync(`${path}/${file}`).isDirectory()) {
          rmEmptyDir(`${path}/${file}`, 1);
          tempFile++;
        }
      } catch (e) {
        /* 单个条目异常不影响整体 */
      }
    });
    if (tempFile === files.length && level !== 0) {
      try {
        fs.rmdirSync(path);
      } catch (e) {
        /* 目录非空(含文件)时忽略 */
      }
    }
  } else {
    level !== 0 && fs.rmdirSync(path);
  }
}

// 每次下载使用独立的临时文件，写完再替换，避免中断时损坏已有图片。
async function saveImage(imgUrl, saveUrl) {
  const tempPath = `${saveUrl}.${randomUUID()}.part`;
  try {
    const { data } = await axios({
      method: "get",
      url: imgUrl,
      responseType: "stream",
    });
    await pipeline(data, fs.createWriteStream(tempPath));
    await fs.promises.rename(tempPath, saveUrl);
  } catch (err) {
    // HTTP 状态码错误时，响应流尚未交给 pipeline。
    err?.response?.data?.destroy?.();
    await fs.promises.rm(tempPath, { force: true }).catch((cleanupErr) => {
      logger.error("清理下载临时文件失败 " + cleanupErr);
    });
    throw err;
  }
  logger.info("图片下载成功: " + imgUrl);
}

function reportDownloadError(source, err) {
  logger.error("图片下载失败 " + err);
  eventBus.emit("on-error", source);
}

// 后台下载只上报错误，调用方无需等待。
function downloadImage(imgUrl, saveUrl) {
  saveImage(imgUrl, saveUrl).catch((err) => {
    reportDownloadError("downloadImage", err);
  });
}

// 更新任务需要等待落盘，失败时交由调用方重试。
async function downloadImageSync(imgUrl, saveUrl) {
  try {
    await saveImage(imgUrl, saveUrl);
    return true;
  } catch (err) {
    reportDownloadError("downloadImageSync", err);
    throw err;
  }
}

module.exports = {
  createDirectory,
  createDirectorySync,
  delDirectory,
  rmEmptyDir,
  downloadImage,
  downloadImageSync,
};
