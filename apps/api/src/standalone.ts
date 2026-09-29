import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { env } from "./env.js";

/**
 * Long-running Node entry (local `pnpm dev:api`, Render `pnpm start`).
 * On Vercel the Hono app is the default export from `./index.ts` instead.
 *
 * Filename must NOT be `server.ts` / `index.ts` / `app.ts`: `@vercel/hono`
 * treats those as serverless entry candidates. This file calls `serve()`, which
 * is invalid on Vercel Functions.
 */
const root = new Hono();
const api = createApp();
root.route("/", api);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// dist/standalone.js -> ../../web/build
const webDist = path.resolve(__dirname, "../../web/build");

if (existsSync(webDist)) {
  root.use(
    "/*",
    serveStatic({
      root: webDist,
    }),
  );
  root.notFound(async (c) => {
    if (c.req.path.startsWith("/api")) {
      return c.json({ error: "Not found" }, 404);
    }
    const response = await serveStatic({
      root: webDist,
      path: "./index.html",
    })(c, async () => undefined);
    if (response instanceof Response) {
      return response;
    }
    return c.json({ error: "Not found" }, 404);
  });
}

const hostname = process.env.HOST?.trim() || "0.0.0.0";
console.log(`API listening on http://${hostname}:${env.port}`);
if (hostname === "0.0.0.0") {
  console.log(`  local:  http://127.0.0.1:${env.port}`);
}
serve({ fetch: root.fetch, port: env.port, hostname });
