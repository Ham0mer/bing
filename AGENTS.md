# Repository Guidelines

## Project Structure

This Bing wallpaper archive has two independent packages.

- `client/` contains the Vue 3 and TypeScript app. Desktop and mobile routes live in `src/pages/pc/` and `src/pages/h5/`. Share UI in `src/components/` and Pinia state in `src/stores/`. Put static assets in `public/` and update both language files in `locales/` when changing UI text.
- `server/index.js` registers Express routes. Put handlers in `server/api/` and SQLite queries, scheduled jobs, and image processing in `server/model/`.

## Local Development and Builds

Use Node.js 24+ and pnpm 8. Run `pnpm install --frozen-lockfile` separately in `client/` and `server/`.

1. In `server/`, run `cp data/config-full.js data/config.js` on first setup. Replace the sample key and keep this file local. Store backups elsewhere. Startup imports SQL dumps from the database directory and deletes each successfully imported dump.
2. Run `pnpm serve` in `server/` to start Express on port 3000 by default.
3. In `client/vite.config.ts`, Vite proxies `/api` and `/img` to **production** (`https://qwq.gs`). For local integration, point both targets to `http://localhost:3000`, then run `pnpm dev` in `client/`.

From `client/`, run `pnpm build` to generate `client/dist/`. Run `pnpm copy-dist` to serve that build through Express from `server/dist/`.

## Coding Style and Naming

Use tabs (width 2), single quotes, and no semicolons in client scripts. Run `pnpm lint` in `client/` for ESLint and Prettier checks. Use kebab-case component names (`image-list.vue`) and camelCase composables and stores (`useImageStore.ts`). On the server, use CommonJS and match the surrounding indentation. Keep comments and logs in Chinese.

## Testing

Add Vitest cases under `client/src/test/` as `*.test.ts`. From `client/`, run `pnpm test` in watch mode or `pnpm exec vitest run` once. No coverage threshold is configured.

Run `pnpm test` in `server/` for Node.js tests in `test/*.test.js`. Smoke-test changed endpoints locally. For example, `GET /api/getList?date=invalid` should return HTTP 400.

## Commits and Pull Requests

Follow the existing lowercase prefix and short Chinese summary, e.g. `docs: 优化README文档结构和内容`. Other examples include `feat:` and `refactor:`.

Describe the change, link relevant issues, and list checks run. Include desktop and mobile screenshots for UI changes.

Agents should leave changes in the working tree unless the user explicitly requests a commit.
