import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

let loaded = false;

/**
 * Loads repo-root `.env` if present, without overriding existing process.env
 * (so Vercel / shell exports always win). Safe when the file is missing.
 */
export function loadDotenv(): void {
  if (loaded) return;
  loaded = true;

  // apps/api/src/lib -> repo root
  const root = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../../../../",
  );
  const envPath = path.join(root, ".env");
  if (!existsSync(envPath)) return;

  for (const raw of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    if (!key || process.env[key] !== undefined) continue;

    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}
