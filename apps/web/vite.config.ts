import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { loadEnv } from "vite";
import { defineConfig, type Plugin } from "vite";
import path from "node:path";
import { fileURLToPath } from "node:url";

const webRoot = path.dirname(fileURLToPath(import.meta.url));
const monorepoRoot = path.resolve(webRoot, "../..");

/**
 * Seed PUBLIC_* for `%sveltekit.env.PUBLIC_*%` in app.html (OG tags).
 * Reuses ORGANIZATION_NAME / EVENT_TITLE / PUBLIC_APP_URL / VERCEL_URL so
 * sellers do not need duplicate env keys for the static head.
 */
function seedPublicOgEnv(mode: string): void {
  const fileEnv = loadEnv(mode, monorepoRoot, "");
  const read = (key: string): string | undefined => {
    const fromProcess = process.env[key]?.trim();
    if (fromProcess) return fromProcess;
    const fromFile = fileEnv[key]?.trim();
    return fromFile || undefined;
  };

  process.env.PUBLIC_ORGANIZATION_NAME =
    read("PUBLIC_ORGANIZATION_NAME") ||
    read("ORGANIZATION_NAME") ||
    "Hiro Techlab";

  process.env.PUBLIC_EVENT_TITLE =
    read("PUBLIC_EVENT_TITLE") || read("EVENT_TITLE") || "TamanduRifa";

  const explicitUrl = read("PUBLIC_APP_URL");
  if (explicitUrl) {
    process.env.PUBLIC_APP_URL = explicitUrl.replace(/\/$/, "");
  } else {
    const vercelHost =
      read("VERCEL_PROJECT_PRODUCTION_URL") || read("VERCEL_URL");
    if (vercelHost) {
      const host = vercelHost.replace(/^https?:\/\//, "").replace(/\/$/, "");
      process.env.PUBLIC_APP_URL = `https://${host}`;
    } else {
      // Dev / local build without URL — relative paths will not work for WhatsApp;
      // keep empty so docs can flag PUBLIC_APP_URL at web build time.
      process.env.PUBLIC_APP_URL = process.env.PUBLIC_APP_URL?.trim() || "";
    }
  }

  const org = process.env.PUBLIC_ORGANIZATION_NAME;
  const event = process.env.PUBLIC_EVENT_TITLE;
  process.env.PUBLIC_OG_DESCRIPTION =
    read("PUBLIC_OG_DESCRIPTION") ||
    `Compre rifas da ${event} · ${org}. Pagamento via PIX e carteira digital de números.`;
}

function logOgEnv(): Plugin {
  return {
    name: "rifa-og-env-log",
    configResolved() {
      const url = process.env.PUBLIC_APP_URL || "(unset — set PUBLIC_APP_URL for absolute og:image)";
      console.log(
        `[rifa-card/web] OG seed: title="${process.env.PUBLIC_EVENT_TITLE} · ${process.env.PUBLIC_ORGANIZATION_NAME}" url=${url}`,
      );
    },
  };
}

export default defineConfig(({ mode }) => {
  seedPublicOgEnv(mode);

  return {
    envDir: monorepoRoot,
    plugins: [tailwindcss(), sveltekit(), logOgEnv()],
    server: {
      // Listen on all interfaces so phones on the same Wi‑Fi can connect
      host: true,
      port: 5173,
      strictPort: true,
      proxy: {
        "/api": {
          target: "http://127.0.0.1:3001",
          changeOrigin: true,
        },
      },
    },
  };
});
