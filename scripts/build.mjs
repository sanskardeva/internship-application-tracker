import { build, context } from "esbuild";
import { cp, mkdir, rm } from "node:fs/promises";
import { resolve } from "node:path";

const watch = process.argv.includes("--watch");
const root = resolve(import.meta.dirname, "..");
const dist = resolve(root, "dist");

const options = {
  bundle: true,
  format: "iife",
  target: "chrome120",
  sourcemap: true,
  outdir: dist,
  entryPoints: {
    "popup/popup": resolve(root, "src/popup/popup.ts"),
    "content/content": resolve(root, "src/content/content.ts"),
    "background/service-worker": resolve(root, "src/background/service-worker.ts")
  }
};

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(resolve(root, "src/manifest.json"), resolve(dist, "manifest.json"));
await cp(resolve(root, "src/popup/popup.html"), resolve(dist, "popup/popup.html"));
await cp(resolve(root, "src/popup/popup.css"), resolve(dist, "popup/popup.css"));

if (watch) {
  const buildContext = await context(options);
  await buildContext.watch();
  console.info("Watching extension source files…");
} else {
  await build(options);
}
