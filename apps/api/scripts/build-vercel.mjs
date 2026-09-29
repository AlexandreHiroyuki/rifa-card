import * as esbuild from "esbuild";
import { mkdirSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "dist");
const outfile = path.join(outDir, "index.mjs");

// Fresh dist so tsc leftovers never ship as the Function entry.
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

/**
 * Self-contained ESM Function for Vercel (`outputDirectory: dist` → `/var/task`).
 * Bundle ALL app deps (hono, postgres, drizzle, shared, …) — dist has no
 * node_modules. Keep a dead `import("hono")` so `@vercel/hono` entry REGEX still
 * matches after bundling removes real imports.
 */
await esbuild.build({
  absWorkingDir: root,
  entryPoints: [path.join(root, "src", "index.ts")],
  outfile,
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  sourcemap: false,
  legalComments: "none",
  // No `external`: Vercel ships only dist/, not node_modules.
  packages: "bundle",
  banner: {
    js: [
      "// @vercel/hono entry detection (side-effect free; hono is bundled below)",
      'false && import("hono");',
      "",
    ].join("\n"),
  },
});

writeFileSync(
  path.join(outDir, "package.json"),
  `${JSON.stringify({ type: "module" }, null, 2)}\n`,
);

const bundled = readFileSync(outfile, "utf8");
const honoDetect =
  /(?:from|require|import)\s*(?:\(\s*)?["']hono["']\s*(?:\))?/.test(bundled);
if (!honoDetect) {
  throw new Error(
    'bundled dist/index.mjs missing hono import marker required by @vercel/hono',
  );
}

console.log(
  `bundled ${path.relative(root, outfile)} (${(bundled.length / 1024).toFixed(1)} KiB, hono-detect=ok, type=module)`,
);
