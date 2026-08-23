import { build, context } from "esbuild";
import { cp, mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const watch = process.argv.includes("--watch");
const withoutOAuth = process.argv.includes("--without-oauth");
const root = resolve(import.meta.dirname, "..");
const dist = resolve(root, "dist");
const staging = resolve(root, ".dist-staging");
const backup = resolve(root, ".dist-backup");

const entryPoints = {
  "popup/popup": resolve(root, "src/popup/popup.ts"),
  "options/options": resolve(root, "src/options/options.ts"),
  "content/content": resolve(root, "src/content/content.ts"),
  "background/service-worker": resolve(root, "src/background/service-worker.ts")
};

function esbuildOptions(outdir) {
  return { bundle: true, format: "iife", target: "chrome120", sourcemap: true, outdir, entryPoints };
}

async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch (error) {
    if (error?.code === "ENOENT") return false;
    throw error;
  }
}

async function loadManifest() {
  const manifest = JSON.parse(await readFile(resolve(root, "src/manifest.json"), "utf8"));
  if (withoutOAuth) {
    console.warn("Building without OAuth configuration because --without-oauth was requested.");
    return manifest;
  }
  try {
    const oauth = JSON.parse(await readFile(resolve(root, "oauth.local.json"), "utf8"));
    const clientId = typeof oauth.clientId === "string" ? oauth.clientId.trim() : "";
    if (!clientId || clientId.startsWith("YOUR_") || !clientId.endsWith(".apps.googleusercontent.com")) {
      throw new Error("oauth.local.json has a placeholder or invalid clientId. Replace the example's YOUR_… value with the Chrome Extension OAuth client ID from Google Cloud.");
    }
    manifest.oauth2 = { client_id: clientId, scopes: ["https://www.googleapis.com/auth/spreadsheets"] };
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
    console.warn("Building without OAuth configuration. Copy oauth.config.example.json to oauth.local.json before connecting Google Sheets.");
  }
  return manifest;
}

async function writeExtension(output, manifest) {
  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
  await writeFile(resolve(output, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  await cp(resolve(root, "src/popup/popup.html"), resolve(output, "popup/popup.html"));
  await cp(resolve(root, "src/popup/popup.css"), resolve(output, "popup/popup.css"));
  await cp(resolve(root, "src/options/options.html"), resolve(output, "options/options.html"));
  await cp(resolve(root, "src/options/options.css"), resolve(output, "options/options.css"));
  await build(esbuildOptions(output));
}

async function replaceDist() {
  await rm(backup, { recursive: true, force: true });
  const hadDist = await exists(dist);
  if (hadDist) await rename(dist, backup);
  try {
    await rename(staging, dist);
  } catch (error) {
    if (hadDist) await rename(backup, dist);
    throw error;
  }
  if (hadDist) await rm(backup, { recursive: true, force: true });
}

// Validate every input before deleting or replacing the current extension build.
const manifest = await loadManifest();
await writeExtension(staging, manifest);
await replaceDist();

if (watch) {
  const buildContext = await context(esbuildOptions(dist));
  await buildContext.watch();
  console.info("Watching extension source files…");
}
