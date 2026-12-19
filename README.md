# 必应每日一图

简体中文 | [English](./README.en-US.md)

<div align="center">
<img src="https://img.shields.io/badge/Docker-Supported-blue?logo=docker&logoColor=white" alt="Docker Supported">
<img src="https://img.shields.io/badge/License-MIT-green" alt="License">
<img src="https://img.shields.io/badge/Demo-QWQ.GS-orange" alt="Demo">
</div>

<br>

<div align="center">
<p><b>沉舟侧畔千帆过，病树前头万木春。</b></p>
<p>每天自动同步必应搜索的高质量壁纸，带你领略世界之美。</p>
<a href="https://QWQ.GS"><strong>查看演示 (DEMO) »</strong></a>
</div>

-----

## ✨ 项目特点

  * **全自动更新**：每日定时同步必应搜索封面，让你的壁纸每天都有新心情。
  * **全栈支持**：自带精美的前后端实现，支持历史图片回溯查看。
  * **多种浏览方式**：支持按日期查询、按标题/版权信息搜索，以及“随缘”随机刷图；支持暗黑模式与中英文切换。
  * **多维度处理**：
      * **画质丰富**：支持 **HD** 与 **UHD** 超清解析。
      * **特效接口**：支持实时生成 **缩略图**、**高斯模糊**、**灰度图**。
      * **极致优化**：专为 [Pmage](https://www.google.com/search?q=https://github.com/androidmumo/pmage) 优化，提供 Base64 极小缩略图。
  * **智能配色**：服务端自动提取图片 **主色调**，前端可根据颜色自动适配 UI，视觉更和谐。

-----

## 🚀 Docker 快速部署

使用 Docker 部署，你无需关心环境配置，只需一行命令即可拥有属于自己的镜像服务。

> **镜像地址**：`ghcr.io/ham0mer/bing:latest`（最新正式版；也可指定具体版本号标签，如 `ghcr.io/ham0mer/bing:v1.0.0`）

### 1\. 环境准备

在 `/opt` 目录下创建项目文件夹并下载配置文件：

```bash
mkdir -p /opt/bing/data && cd /opt/bing

# 下载完整配置文件 (data 目录会挂载到容器内)
wget -O data/config.js https://raw.githubusercontent.com/Ham0mer/bing/refs/heads/main/server/data/config-full.js
```

> [\!TIP]
> 请在启动前编辑 `data/config.js`，根据你的实际需求填写配置项。

数据库使用内置 SQLite，无需安装 MySQL。图片和数据库文件 `bing.sqlite` 都保存在 `data` 目录，请做好持久化和备份。

> [\!IMPORTANT]
> **从旧版 (MySQL) 迁移**：用 `mysqldump` 导出 `bing` 表，将 `.sql` 文件放进 `/opt/bing/data`，**在首次启动新版本之前**放好。容器启动时会自动导入，成功后删除该 SQL 文件；导入失败时文件会保留且容器启动失败，可查看日志排查。请提前在其他位置保留一份备份。
>
> ```bash
> mysqldump --no-create-info --complete-insert -u bing -p bing bing > /opt/bing/data/bing.sql
> ```

### 2\. 编排与启动

下载 `docker-compose.yml` 并启动服务：

```bash
# 下载编排文件
wget -O docker-compose.yml https://raw.githubusercontent.com/Ham0mer/bing/refs/heads/main/docker-compose.yml

# 启动服务并查看日志
docker compose up -d && docker compose logs -f -t
```

> [\!NOTE]
> **首次启动提示**：程序启动时会自动拉取并处理当天图片。如果页面暂时空白，请稍等片刻，待处理完成后刷新即可。

-----

## 📖 更多文档

| 文档类型 | 链接地址 |
| :--- | :--- |
| **服务端 (Backend)** | [进入查看](./server/README.md) |
| **前端 (Frontend)** | [进入查看](./client/README.md) |

-----

<div align="center">
<sub>Built with ❤️ by Ham0mer</sub>
</div>