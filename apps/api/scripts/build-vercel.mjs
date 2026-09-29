import * as esbuild from "esbuild";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "dist");
const outfile = path.join(outDir, "index.mjs");

// Fresh dist so tsc leftovers never ship as the Function entry.
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

/**
 * Bundle the Vercel entry + workspace `@rifa-card/shared` into one ESM file.
 * `@vercel/hono` with `outputDirectory: dist` deploys that folder as `/var/task`.
 * Emit `.mjs` and a local `package.json` `"type":"module"` so Node never treats
 * the entry as CJS (`Cannot use import statement outside a module`).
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
  external: [
    "hono",
    "hono/*",
    "@hono/node-server",
    "@hono/node-server/*",
    "postgres",
  ],
});

writeFileSync(
  path.join(outDir, "package.json"),
  `${JSON.stringify({ type: "module" }, null, 2)}\n`,
);

console.log(
  `bundled ${path.relative(root, outfile)} (+ package.json type=module)`,
);
