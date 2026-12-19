# Bing Image of the Day

[简体中文](./README.md) | English

<div align="center">
<img src="https://img.shields.io/badge/Docker-Supported-blue?logo=docker&logoColor=white" alt="Docker Supported">
<img src="https://img.shields.io/badge/License-MIT-green" alt="License">
<img src="https://img.shields.io/badge/Demo-QWQ.GS-orange" alt="Demo">
</div>

<br>

<div align="center">
<p><b>Beyond the sunken ship, a thousand sails glide by.</b></p>
<p>Syncs the high-quality Bing homepage wallpaper every day, bringing the beauty of the world to you.</p>
<a href="https://QWQ.GS"><strong>View the demo »</strong></a>
</div>

-----

## ✨ Features

  * **Fully automatic updates**: fetches the Bing homepage image on a daily schedule.
  * **Full stack**: ships with both frontend and backend, and lets you browse past images.
  * **Multiple ways to browse**: look up a specific date, search titles and copyright text, or roll the dice for a random batch; dark mode and Chinese/English UI included.
  * **Image processing**:
      * **Resolutions**: **HD** and **UHD**.
      * **Variants**: **thumbnail**, **Gaussian blur** and **greyscale** versions are generated for every image.
      * **Optimized for [Pmage](https://github.com/androidmumo/pmage)**: the API returns a tiny base64 placeholder for progressive loading.
  * **Smart colors**: the server extracts each image's **dominant colors** so the frontend can match its UI to the picture.

-----

## 🚀 Docker Quick Start

With Docker there is no environment to set up: one command gets you your own instance.

> **Image**: `ghcr.io/ham0mer/bing:latest` (latest stable release; pin a specific version tag such as `ghcr.io/ham0mer/bing:v1.0.0` if you prefer)

### 1\. Prepare

Create a project folder under `/opt` and download the config file:

```bash
mkdir -p /opt/bing/data && cd /opt/bing

# Download the full config template (the data directory is mounted into the container)
wget -O data/config.js https://raw.githubusercontent.com/Ham0mer/bing/refs/heads/main/server/data/config-full.js
```

> [\!TIP]
> Edit `data/config.js` to suit your needs before starting.

The database is a built-in SQLite file, so no MySQL is needed. Images and the database file `bing.sqlite` are both stored in the `data` directory; make sure it is persisted and backed up.

> [\!IMPORTANT]
> **Migrating from an older (MySQL) version**: export the `bing` table with `mysqldump` and put the `.sql` file into `/opt/bing/data` **before the first start of the new version**. The container imports it on startup and deletes the SQL file on success; if the import fails, the file is kept and the container exits so you can check the logs. Keep a backup copy somewhere else.
>
> ```bash
> mysqldump --no-create-info --complete-insert -u bing -p bing bing > /opt/bing/data/bing.sql
> ```

### 2\. Compose and start

Download `docker-compose.yml` and start the service:

```bash
# Download the compose file
wget -O docker-compose.yml https://raw.githubusercontent.com/Ham0mer/bing/refs/heads/main/docker-compose.yml

# Start the service and follow the logs
docker compose up -d && docker compose logs -f -t
```

> [\!NOTE]
> **First start**: the app fetches and processes today's image on startup. If the page is empty at first, wait a moment and refresh once processing has finished.

-----

## 📖 More Documentation

| Topic | Link |
| :--- | :--- |
| **Backend** | [Read](./server/README.md) (Chinese) |
| **Frontend** | [Read](./client/README.md) (Chinese) |

-----

<div align="center">
<sub>Built with ❤️ by Ham0mer</sub>
</div>
