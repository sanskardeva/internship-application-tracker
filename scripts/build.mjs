import { build, context } from "esbuild";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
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
    "options/options": resolve(root, "src/options/options.ts"),
    "content/content": resolve(root, "src/content/content.ts"),
    "background/service-worker": resolve(root, "src/background/service-worker.ts")
  }
};

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
const manifest = JSON.parse(await readFile(resolve(root, "src/manifest.json"), "utf8"));
try {
  const oauth = JSON.parse(await readFile(resolve(root, "oauth.local.json"), "utf8"));
  if (typeof oauth.clientId !== "string" || !oauth.clientId.endsWith(".apps.googleusercontent.com") || oauth.clientId.startsWith("YOUR_")) {
    throw new Error("oauth.local.json must contain a valid Chrome extension OAuth clientId.");
  }
  manifest.oauth2 = {
    client_id: oauth.clientId,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"]
  };
} catch (error) {
  if (error?.code !== "ENOENT") throw error;
  console.warn("Building without OAuth configuration. Copy oauth.config.example.json to oauth.local.json before connecting Google Sheets.");
}
await writeFile(resolve(dist, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
await cp(resolve(root, "src/popup/popup.html"), resolve(dist, "popup/popup.html"));
await cp(resolve(root, "src/popup/popup.css"), resolve(dist, "popup/popup.css"));
await cp(resolve(root, "src/options/options.html"), resolve(dist, "options/options.html"));
await cp(resolve(root, "src/options/options.css"), resolve(dist, "options/options.css"));

if (watch) {
  const buildContext = await context(options);
  await buildContext.watch();
  console.info("Watching extension source files…");
} else {
  await build(options);
}
