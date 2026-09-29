import * as esbuild from "esbuild";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outfile = path.join(root, "dist", "index.js");

mkdirSync(path.dirname(outfile), { recursive: true });

/**
 * Bundle the Vercel entry + workspace `@rifa-card/shared` into one ESM file.
 * `@vercel/hono` with `outputDirectory: dist` picks this up; keep `hono` /
 * `postgres` external so the file still matches the hono-import REGEX and so
 * those deps resolve from node_modules.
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

console.log(`bundled ${path.relative(root, outfile)}`);
