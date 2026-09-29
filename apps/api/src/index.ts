import { Hono } from "hono";

/**
 * Vercel (Hono / Services) entry — export the app, do not call `serve()`.
 * Local + Render use `standalone.ts` instead.
 *
 * The direct `hono` import is required: `@vercel/hono` only accepts entry files
 * that match `from|require|import … "hono"`. Without it, detection skips this
 * file and would pick another candidate (previously `server.ts`) that calls
 * `serve()`, which crashes serverless with FUNCTION_INVOCATION_FAILED.
 */
async function loadApp(): Promise<Hono> {
  try {
    const { createApp } = await import("./app.js");
    return createApp();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("API failed to boot", err);
    const fallback = new Hono().basePath("/api");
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

export default await loadApp();
