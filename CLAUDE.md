# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Bing daily wallpaper mirror (必应每日一图). Two independent packages, no root `package.json`:

- `server/` — Node.js (CommonJS) + Express + SQLite (built-in `node:sqlite`, Node ≥24). Downloads the daily Bing image, generates variants, stores metadata, serves the API and the built frontend.
- `client/` — Vue 3 + Vite + TypeScript SPA, built on the "tov-template" preset (lots of convention-based auto-wiring, see below).

Code comments and logs are in Chinese; keep that convention.

## Relationship to upstream

This repo is a fork of `androidmumo/bing`, last fully synced with upstream `e8f0eec` (v1.3.7, 2026-08-27). Most files match upstream exactly, except that upstream client code is run through `eslint --fix`, which only changes formatting. When syncing again, take upstream files as they are and re-apply only these fork customizations:
- Server: `/api/getBing` and `/api/getRandomInfo` (`index.js`, `config/config.js`, `api/getRandomInfo.js`); the fork's own recursive `model/delete.js`; branding in `data/config-full.js`; the server README API docs; `.gitignore` also ignores `server/data/*.sql`.
- Client: both headers destructure `languageName` from `useLanguage()` (upstream's template uses it but forgets to destructure it, so the language button's tooltip is missing); Baidu analytics removed from `index.html`; dev proxy → `qwq.gs` (`vite.config.ts`); H5 footer copyright `qwq.gs`; `image-list.vue` uses `loadCount: 2` (initial value and both watchers) so scrolling only auto-loads once. It also fixes an upstream load-chain bug (see Client architecture): a `listVersion` that goes into each item's `:key`, plus guards in `onload`/`onerror`.
- Deploy: GHCR instead of Docker Hub in the workflow (tag strategy and `APP_VERSION` match upstream); `docker-compose.yml`; the fork's own README/README.en-US (upstream's English README is the original author's personal page).

## Commands

### Server (run from `server/` — all paths are relative to the cwd)

```bash
cp data/config-full.js data/config.js   # required, gitignored
npx pnpm@8 install   # pnpm-lock.yaml is the only lockfile
npm run serve        # node index.js
npm run import:mysql <dump.sql>         # one-off import of a legacy MySQL dump
```

- Requires Node ≥24. The database file `data/bing.sqlite` (override with `DATABASE_FILE`) and its tables are created on startup.
- `npm run dev` passes a `dev` arg that is currently ignored (the dev-only gating in `index.js` is commented out).
- No tests or linter on the server.

### Client (run from `client/`, pnpm 8; Docker builds it on Node 24)

```bash
pnpm install --frozen-lockfile   # with pnpm 8 (npx pnpm@8 ...)
pnpm dev                 # Vite dev server on 0.0.0.0
pnpm build               # outputs client/dist
pnpm copy-dist           # copies client/dist into server/dist so Express can serve it
pnpm lint / pnpm lint:fix
pnpm typecheck           # vue-tsc --noEmit
pnpm test                # vitest (watch mode)
pnpm vitest run src/test/index.test.ts   # single file
pnpm vitest run -t "snapshot"            # single test by name
```

The Vite dev server proxies `/api` and `/img` to the **live production site `https://qwq.gs`** (`client/vite.config.ts`), not to a local server. Change the proxy target to `http://localhost:3000` to develop against a local backend.

The only tests are template placeholders in `client/src/test/`.

Client dependency gotchas:
- Any non-frozen resolve (`pnpm add`, `pnpm install` without the lockfile) pulls `@intlify/shared@12.0.0-alpha`, and `vite build` then fails while loading `vite.config.ts` (`ERR_PACKAGE_PATH_NOT_EXPORTED`). Stick to the committed lockfile.
- `pnpm typecheck` runs an unpinned `npx vue-tsc`. The latest version brings TypeScript 6, which rejects this tsconfig. Use `vue-tsc@1.0.x` against the project's TypeScript 4.8 instead. The only expected errors are the two footers importing `version.json`, which `vite.config.ts` generates at build time.

### Docker / release

- `Dockerfile` is multi-stage, with `node:24-alpine` in both stages: it builds `client/` with pnpm, then copies `dist/` into the server image and runs `node index.js` on port 3000 (timezone fixed to Asia/Shanghai). Both stages use pnpm 8, so the lockfiles must stay in lockfile v6 format; regenerate them with `npx pnpm@8 install --lockfile-only`, not a newer pnpm.
- Version display: the `APP_VERSION` build arg (default `dev`) becomes `version` in `client/version.json`, which `vite.config.ts` writes at build time next to `compileTime`. Both footers show it.
- `docker-compose.yml` maps `2333:3000` and mounts `./data` → `/usr/src/app/data`, so the host must provide `./data/config.js`; images and `bing.sqlite` persist there.
- `.github/workflows/docker-image.yml` runs only when a GitHub Release is published. It pushes `ghcr.io/<repo>:<release tag>`, plus `:latest` only when the tag has no `-` (so pre-releases such as `v1.4.0-alpha.1` never move `latest`), and it passes the tag as `APP_VERSION`.

## Server architecture

**Two config files with different roles:**
- `server/config/config.js` — internal, fixed in Docker: image dir (`data/resources`), SQLite file path, table names, `databaseVersion`, static URL prefix (`img`), and every API route path (`apiConfig`). Routes in `index.js` are built from these constants, so rename routes here.
- `server/data/config.js` — user config (copied from `data/config-full.js`): port, daily `updateTime`, `DelayTime`, `surviveDays`, `retryTimeout`, auth `key`, and `infoConfig` (footer links/HTML slots returned verbatim by `/api/getWebInfo`). When adding a user option, add it to `config-full.js` too.

**Startup flow (`index.js`):** `install()` creates tables → `upgrade()` runs schema migrations → `importSqlFilesOnStartup()` imports and deletes any `*.sql` mysqldump files in `data/` → start cron → fork an update immediately → only then `app.listen`. Any failure in this chain exits the process. Express serves `/img` from `data/resources`, the SPA from `server/dist`, and the API routes.

**Update/cleanup run as forked child processes**, not as imported functions: `childProcess.fork("./model/update.js")` and `fork("./model/delete.js")`. These files execute on load (`updateBing()` / `deleteExpired()` at the bottom). They're triggered by the cron job (`model/cron.js` emits `to-update` on `eventBus`), by startup, and by the key-protected `/api/update` and `/api/delete` routes (`?key=...`).

**Error handling via event bus:** helpers in `model/` (`conn.js`, `request.js`, `processImage.js`, `fileOperations.js`) emit `eventBus.emit("on-error", tag)` instead of throwing. `update.js`/`delete.js` collect these into `errorList` and retry with backoff (update: up to 10 times, `retryTimeout * n`; delete: up to 3). New helpers used by these scripts should follow the same pattern or failures won't trigger a retry.

**Image pipeline (`model/update.js`):** fetches `cn.bing.com/HPImageArchive.aspx` → downloads HD + UHD → Jimp generates greyscale, 480×270 thumbnail, and gaussian-blur variants → 16×9 base64 placeholder + node-vibrant palette → upserts one row per date. File layout is date-derived:

```
data/resources/YYYY/MM/DD/YYYY-MM-DD_{hd,uhd,hd_greyscale,hd_thumbnail_480_270,hd_gaussian_20}.jpg
```

The DB stores `url` and `color` as JSON strings of relative `/img/...` paths; `utils/reduceRes.js` parses them before responding. `/api/getImage` and `/api/getBing` skip the DB and build file paths straight from dates (`getBing`/`getRandomInfo` pick a random date after a hard-coded `2023-11-03`).

**DB access:** single `operateDb(sql, params)` in `model/conn.js`, wrapping a synchronous `DatabaseSync` connection in the old async `{ code, data }` shape. SELECT/PRAGMA/WITH return rows (`.all()`); everything else returns run info. Each process (the main server and every forked update/delete) opens its own connection; WAL mode + `busy_timeout` let them share the file. Use `?` placeholders for values; only table names from config are interpolated. `bing.date` is `UNIQUE`, and `update.js` relies on it for `INSERT … ON CONFLICT(date) DO UPDATE`.

**Schema migrations (`model/upgrade.js`):** `install.js` creates the v1 SQLite schema (the `'0>1'` step is a no-op left over from the MySQL era). `upgrade.js` reads the version from the `info` table and runs steps from `stepUpgradeList` until it reaches `installConfig.databaseVersion`. To change the schema, keep `install.js` as is, add an `'N>N+1'` step (e.g. `ALTER TABLE … ADD COLUMN`) and bump `databaseVersion`, so fresh installs and existing databases follow the same path.

**MySQL import (`scripts/`, `model/importOnStartup.js`):** `import-mysql-sql.js` parses a mysqldump (both the pre-v1 layout without `title` and the current one) and passes the rows to `import-records.js`, which upserts them in one transaction and **keeps the original `id`s**. An id that collides with an existing row of a different date makes the import fail.

## Client architecture

Much of the wiring is implicit via `client/presets/tov.ts`. Know these before adding files:

- **File-based routing** (`unplugin-vue-router`) from `src/pages/` (`.vue` and `.md`). Route meta goes in `<route lang="yaml">` blocks. Hash history.
- **Layouts** via `vite-plugin-vue-meta-layouts` from `src/layouts/` (`default.vue` unless meta says otherwise).
- **Modules** in `src/modules/*.ts` are auto-installed (`vite-plugin-use-modules`): each default-exports `(app) => void`. Router, pinia, i18n, pmage, nprogress, mock live here. `main.ts` only mounts.
- **Auto-imports**: Vue/pinia/vue-router/vue-i18n/@vueuse APIs **and** everything in `src/stores/` and `src/composables/` are global (e.g. `useWebInfoStore()` in `App.vue` has no import). Components in `src/components/` and Vant/Arco/icons are auto-registered. Generated type files live in `presets/types/` (`auto-imports.d.ts`, `components.d.ts`, `type-router.d.ts`) and are regenerated by the dev server.
- `pnpm auto:create` / `auto:remove` (plop) scaffolds pages/components/stores from `scripts/template/*.hbs`.

**Device split:** the router guard in `src/modules/router.ts` redirects `/` to `/pc` or `/h5` based on `screen.availWidth < 1200` and applies dark mode. `pages/pc.vue` and `pages/h5.vue` are parent routes setting `meta.agent`; each has its own `index.vue`/`detail.vue` and SCSS under `src/styles/{pc,h5}/`. `useImageStore` picks page size from `meta.agent` (pc 9, h5 5) and paginates with `vue-request`'s `useLoadMore`. It also holds the search state: `image-search.vue` sits in both headers and is hidden while the back button is shown. Calling `search()` updates `filters` (`date`/`keyword`, which are sent to `/api/getList`), bumps `filterVersion` (which resets the pmage load chain) and refreshes the list. The store also holds a "random mode" (the dice button in both headers, served by `/api/getRandom`), with its own `randomList`. `image-list.vue` renders that list instead of `dataList` while the mode is on. Bumping `randomVersion` resets the sequential pmage load chain, and it is part of each item's `:key`, so items remount when the mode changes. Without that, thumbnails can stay stuck on the placeholder. Searching always exits random mode.

**Image load chain (`image-list.vue`):** thumbnails load one at a time. `beforeLoad(next, index)` registers in `loadMap[index]`, and each `onload`/`onerror` starts `index + 1`. Because the chain is keyed by **index**, any list item that Vue reuses across a list replacement never re-registers, and every image after it stays on the placeholder. Upstream had this bug after search → clear, and it reproduces every time. The fork fixes it like this:
- When `refreshing` turns true, a flag is set. The next `dataList` change (a pre-flush watcher, so it lands in the same render) clears `loadMap` and bumps `listVersion`, which is part of each item's `:key`, so all items remount once.
- Bumping when `refreshing` turns false instead causes a second render, which unmounts freshly mounted pmage components.
- `onload`/`onerror` ignore indexes that are no longer in `loadMap`.

pmage itself throws `Cannot read properties of null (reading 'insertBefore')` if a component unmounts before its image finishes loading. It is harmless console noise that also happens upstream, and it can't be fixed from this repo.

**API layer:** `src/api/index.ts` (relative `/api/*` URLs) over the axios instance in `src/utils/http.ts`. The response type is `src/types/imageStore.ts`. `/api/getList` returns the count as both the legacy `totle` (which the client reads) and `total`. Progressive image loading uses the `pmage` plugin with the server-provided base64/thumbnail.

**Style:** Prettier with tabs, no semicolons, single quotes (`.prettierrc.json`, `.editorConfig`). ESLint includes the generated auto-import globals file.
