import { build, context } from "esbuild";
import { cp, mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const watch = process.argv.includes("--watch");
const withoutOAuth = process.argv.includes("--without-oauth");
const checkOnly = process.argv.includes("--check-only");
const root = resolve(import.meta.dirname, "..");
const dist = resolve(root, "dist");
const staging = resolve(root, ".dist-staging");
const backup = resolve(root, `.dist-backup-${Date.now()}`);

const entryPoints = {
  "popup/popup": resolve(root, "src/popup/popup.ts"),
  "options/options": resolve(root, "src/options/options.ts"),
  "content/content": resolve(root, "src/content/content.ts"),
  "background/service-worker": resolve(root, "src/background/service-worker.ts")
};

function esbuildOptions(outdir, edgeClientId) {
  return {
    bundle: true, format: "iife", target: "chrome120", sourcemap: true, outdir, entryPoints,
    define: { __EDGE_OAUTH_CLIENT_ID__: JSON.stringify(edgeClientId) }
  };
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

async function renameWithRetry(source, destination) {
  let lastError;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    try {
      await rename(source, destination);
      return;
    } catch (error) {
      lastError = error;
      if (!(["EPERM", "EBUSY", "ENOTEMPTY"]).includes(String(error?.code)) || attempt === 7) throw error;
      await delay(150);
    }
  }
  throw lastError;
}

function localClientId(value, key) {
  if (value === undefined) return "";
  const clientId = typeof value === "string" ? value.trim() : "";
  if (!clientId || clientId.startsWith("YOUR_") || !clientId.endsWith(".apps.googleusercontent.com")) {
    throw new Error(`oauth.local.json has a placeholder or invalid ${key}. Replace the example's YOUR_… value with the OAuth client ID from Google Cloud.`);
  }
  return clientId;
}

async function loadBuildConfig() {
  const manifest = JSON.parse(await readFile(resolve(root, "src/manifest.json"), "utf8"));
  if (withoutOAuth) {
    console.warn("Building without OAuth configuration because --without-oauth was requested.");
    return { manifest, edgeClientId: "" };
  }
  try {
    const oauth = JSON.parse(await readFile(resolve(root, "oauth.local.json"), "utf8"));
    const chromeClientId = localClientId(oauth.chromeClientId ?? oauth.clientId, "chromeClientId");
    const edgeClientId = localClientId(oauth.edgeClientId, "edgeClientId");
    if (!chromeClientId && !edgeClientId) throw new Error("oauth.local.json must contain chromeClientId and/or edgeClientId.");
    if (chromeClientId) manifest.oauth2 = { client_id: chromeClientId, scopes: ["https://www.googleapis.com/auth/spreadsheets"] };
    return { manifest, edgeClientId };
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
    console.warn("Building without OAuth configuration. Copy oauth.config.example.json to oauth.local.json before connecting Google Sheets.");
  }
  return { manifest, edgeClientId: "" };
}

async function writeExtension(output, manifest, edgeClientId) {
  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
  await writeFile(resolve(output, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  await cp(resolve(root, "src/popup/popup.html"), resolve(output, "popup/popup.html"));
  await cp(resolve(root, "src/popup/popup.css"), resolve(output, "popup/popup.css"));
  await cp(resolve(root, "src/options/options.html"), resolve(output, "options/options.html"));
  await cp(resolve(root, "src/options/options.css"), resolve(output, "options/options.css"));
  await build(esbuildOptions(output, edgeClientId));
}

async function replaceDist() {
  const hadDist = await exists(dist);
  if (hadDist) await renameWithRetry(dist, backup);
  try {
    await renameWithRetry(staging, dist);
  } catch (error) {
    if (hadDist) await renameWithRetry(backup, dist);
    throw error;
  }
  if (hadDist) {
    try {
      await rm(backup, { recursive: true, force: true });
    } catch {
      console.warn("The previous build is still in use and will remain in an ignored .dist-backup folder until it can be removed.");
    }
  }
}

// Validate every input before deleting or replacing the current extension build.
const buildConfig = await loadBuildConfig();
await writeExtension(staging, buildConfig.manifest, buildConfig.edgeClientId);
if (checkOnly) {
  await rm(staging, { recursive: true, force: true });
  console.info("Build verification completed without replacing dist.");
} else {
  await replaceDist();
}

if (watch && !checkOnly) {
  const buildContext = await context(esbuildOptions(dist, buildConfig.edgeClientId));
  await buildContext.watch();
  console.info("Watching extension source files…");
}
