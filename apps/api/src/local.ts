import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { env } from "./env.js";

/**
 * Local-only Node listener (`pnpm dev` / `pnpm --filter @rifa-card/api dev`).
 * Production is Vercel Functions via `./index.ts` (esbuild → `dist/index.js`).
 *
 * Filename must stay outside `@vercel/hono` entry names (`index` / `server` /
 * `app`). Those call `serve()`, which crashes serverless Functions.
 */
const app = createApp();
const hostname = process.env.HOST?.trim() || "0.0.0.0";
console.log(`API listening on http://${hostname}:${env.port}`);
if (hostname === "0.0.0.0") {
  console.log(`  local:  http://127.0.0.1:${env.port}`);
}
serve({ fetch: app.fetch, port: env.port, hostname });
