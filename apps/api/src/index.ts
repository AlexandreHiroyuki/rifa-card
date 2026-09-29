import { Hono } from "hono";
import { createApp } from "./app.js";
import { getEnv } from "./env.js";

/**
 * Vercel (Hono / Services) entry — export the app; do not call `serve()`.
 * Local Node listener: `./local.ts`.
 *
 * Must statically import `hono` so `@vercel/hono` detects this file.
 * Keep sync (no top-level await / dynamic import).
 */
function boot(): Hono {
  try {
    getEnv();
    return createApp();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("API failed to boot", err);
    const fallback = new Hono();
    fallback.all("*", (c) =>
      c.json(
        {
          error: "boot_failed",
          message,
        },
        503,
      ),
    );
    return fallback;
  }
}

export default boot();
