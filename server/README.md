# bing-serve

### 使用 node.js 构建的必应每日一图服务端



### 环境准备

- Node.js 24 及以上（使用内置的 `node:sqlite`，无需安装数据库）



### 配置

#### 用户配置

用户配置文件在 `data/config.js` 。

这个配置文件中的配置项可以由用户自定义。

请复制完整配置文件 `data/config-full.js` 中的内容并创建 `data/config.js` 。用户配置文件中包含了基础配置和网站信息配置。

```javascript
// 用户配置文件 config.js

// 基础配置
const baseConfig = {
  port: 3000, // 服务启动端口号
  updateTime: "00:01:00", // 每天更新时间 (开始从必应官方服务器下载图片的时间)
  DelayTime: 5, // 延迟时间（分钟） 即每天00:05：00的时候才显示当天的图片。性能较差的实例应适当调大此值 (仅针对'/api/getImage'接口)
  surviveDays: 90, // 图片存活天数（即图片保存多少天，到期即清理） 0为不清理
  retryTimeout: 10000, // 错误重试间隔。共重试10次，每次间隔时间递增，这里指的是首次间隔时间 (单位:ms)
  key: 'abcdefgh', // 鉴权密钥。用于需要鉴权才能访问的接口
};

// 网站信息配置
const infoConfig = {
  link: [
    {
      label: "必应每日一图", // 链接名称
      url: "https://bing.com/" // 链接地址
    },
    {
      label: "必应每日一图",
      url: "https://bing.com/"
    }
  ],
  copyright: `Copyright © 2020-2026`, // 版权信息
  htmlSlot: {
    beforeFooter: ``, // 页脚上方HTML插槽
    afterFooter: `` // 页脚下方HTML插槽
  }
}

module.exports = {
  baseConfig,
  infoConfig,
};
```



#### 内部配置

用户配置文件在 `config/config.js` 。

这个配置文件中的配置项是默认的，无法在docker版本中由用户自定义。

内部配置文件中包含了安装配置、API基础配置、API接口路径配置。

```javascript
// 内部配置文件 config.js

// 安装配置
const installConfig = {
  databaseVersion: 1,
  databaseFile: process.env.DATABASE_FILE || "data/bing.sqlite", // SQLite 数据库文件 (相对于服务端根目录)
  dir: "data/resources", // 图片在服务端的真实保存路径 (相对于根目录、首尾不能为'/'')
  databaseTable: "bing", // 数据库表名-数据 (可在安装前更改)
  databaseTableInfo: "info", // 数据库表名-信息 (可在安装前更改)
}

// API基础配置
const apiBaseConfig = {
  static: "img", // 图片静态托管路径 (url访问图片时的路径、首尾不能为'/'')
}

// API接口后缀配置(接口url后缀、首尾不能为'/'')
const apiConfig = {
  UPDATE: "api/update", // 手动更新图片（需要key）
  DELETE: "api/delete", // 手动清理图片（需要key）
  GET_IMAGE: "api/getImage", // 获取当天图片
  GET_LIST: "api/getList", // 获取图片列表
  GET_INFO: "api/getInfo", // 获取图片详情
  GET_RANDOM: "api/getRandom", // 随机图片列表
  GET_WEBINFO: "api/getWebInfo", // 获取网站信息
  GET_BING: "api/getBing", // 获取随机图片
  GET_RANDOM_INFO: "api/getRandomInfo", // 获取随机数据信息
};

module.exports = {
  installConfig,
  apiBaseConfig,
  apiConfig,
};

```



### 安装

##### 安装依赖

依赖版本由 `pnpm-lock.yaml` 锁定（pnpm 8，与 Docker 构建一致）：

```
npx pnpm@8 install
```



### 启动

#### 生产环境

```
npm run serve
```

#### 开发环境

```
npm run dev
```



### 从 MySQL 迁移

旧版本使用 MySQL 存储数据，现已改为内置 SQLite（`data/bing.sqlite`），首次启动时自动建表。迁移旧数据有两种方式：

推荐这样导出：

```
mysqldump --no-create-info --complete-insert \
  -h <host> -u <user> -p <database> bing > bing.sql
```

- **启动时自动导入**：将 `.sql` 文件放进 `data/` 目录（Docker 部署即映射到 `/usr/src/app/data` 的宿主机目录）后启动服务。程序会按文件名顺序导入，成功后删除 SQL 文件；失败时保留文件并终止启动。
- **手动导入**：`npm run import:mysql <dump.sql>`，或导入 JSON 数组：`npm run import:mysql-json <bing.json>`。

导入器支持 mysqldump 的批量 `INSERT`、完整字段列表、MySQL 字符串转义以及旧版七字段表结构；建表、锁表等 MySQL 专用语句会被忽略。导入会保留原记录的 `id`（前端详情页链接依赖它），同日期的记录会被覆盖。请在新版本**首次启动之前**完成导入，否则新抓取的记录可能与旧数据的 `id` 冲突导致导入失败。



# 🖼️ QWQ 图片 API 接口文档

**Base URL:** `https://qwq.gs/api`

---

## 1. 获取今日图片
直接重定向或返回当天的图片资源。可直接用于 `<img>` 标签的 `src` 属性。

- **请求地址**: `/getImage`
- **请求方法**: `GET`
- **请求参数**: 无
- **示例**: 
  `https://qwq.gs/api/getImage`

---

## 2. 获取图片列表
支持分页查询历史图片数据，可按日期或关键词筛选。

- **请求地址**: `/getList`
- **请求方法**: `GET`
- **请求参数**:

| 参数名 | 类型 | 说明 | 示例 |
| :--- | :--- | :--- | :--- |
| `pageSize` | Number | 每页数据条数，最大 100 | 10 |
| `currentPage` | Number | 当前目标页码 | 1 |
| `date` | String | 可选，精确日期，格式为 `YYYY-MM-DD`；格式无效时返回 400 | 2021-04-15 |
| `keyword` | String | 可选，搜索标题或版权信息，最多 100 字 | 加拿大 |

- **示例**:
  `https://qwq.gs/api/getList?pageSize=3&currentPage=1&keyword=加拿大`

- **返回示例**（`totle` 为旧字段名，与 `total` 相同，保留以兼容旧客户端）:
```json
{
    "totle": 10,
    "total": 10,
    "list": [
        {
            "id": 7,
            "title": "亚伯拉罕湖中的树 (© Getty Images)",
            "date": "2021-04-15",
            "url": {
                "hd": "https://qwq.gs/img/...",
                "uhd": "https://qwq.gs/img/...",
                "thumbnail": "https://qwq.gs/img/..."
            },
            "color": {
                "Vibrant": "#24a3c8",
                "Muted": "#5182ac"
            },
            "timestamp": "2021-04-15T08:34:50.000Z"
        }
    ]
}
```

---

## 3. 获取图片详情
通过图片 ID 获取指定图片的详细元数据。

- **请求地址**: `/getInfo`
- **请求方法**: `GET`
- **请求参数**:

| 参数名 | 类型 | 说明 | 示例 |
| :--- | :--- | :--- | :--- |
| `id` | Number | 数据唯一 ID | 1 |

- **返回示例**:
```json
{
    "info": {
        "id": 1,
        "title": "塞勒斯堡的玉米迷宫 (© Getty Images)",
        "date": "2023-10-23",
        "base64": "data:image/jpeg;base64,...",
        "url": {
            "hd": "/img/2023/10/23/2023-10-23_hd.jpg",
            "uhd": "/img/2023/10/23/2023-10-23_uhd.jpg",
            "thumbnail": "/img/2023/10/23/2023-10-23_hd_thumbnail.jpg"
        }
    }
}
```

---

## 4. 获取随机图片列表
从全部已保存的图片中随机返回一批，前端"随缘"按钮使用此接口。

- **请求地址**: `/getRandom`
- **请求方法**: `GET`
- **请求参数**:

| 参数名 | 类型 | 说明 | 示例 |
| :--- | :--- | :--- | :--- |
| `count` | Number | 返回条数，默认 9，最大 50 | 9 |

- **返回示例**:
```json
{
    "count": 9,
    "list": [ /* 与 getList 的 list 字段结构相同 */ ]
}
```

---

### 📝 说明
1. **图片地址**: 详情接口返回的 `url` 若为相对路径（如 `/img/...`），需自行拼接前缀 `https://qwq.gs`。
2. **颜色提取**: `color` 字段包含了图片调色板信息，可用于 UI 适配。
3. **Base64**: `base64` 字段可用于在图片加载完成前的占位展示。