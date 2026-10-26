import { readFile, rm } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { Buffer } from "node:buffer";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const config = JSON.parse(await readFile(resolve(root, "oauth.local.json"), "utf8"));
if (typeof config.edgeClientId !== "string" || !config.edgeClientId.trim() || config.edgeClientId.trim().startsWith("YOUR_") || !config.edgeClientId.trim().endsWith(".apps.googleusercontent.com")) {
  throw new Error("Set a real edgeClientId in oauth.local.json before packaging for Edge.");
}
const build = spawnSync(process.execPath, [resolve(root, "scripts/build.mjs")], { cwd: root, stdio: "inherit" });
if (build.status !== 0) throw new Error("Extension build failed.");
const manifest = JSON.parse(await readFile(resolve(root, "dist/manifest.json"), "utf8"));
const id = [...createHash("sha256").update(Buffer.from(manifest.key, "base64")).digest("hex").slice(0, 32)]
  .map((digit) => String.fromCharCode(97 + Number.parseInt(digit, 16))).join("");
const archive = resolve(root, "internship-tracker-edge.zip");
await rm(archive, { force: true });
const zip = spawnSync("zip", ["-qr", archive, "."], { cwd: resolve(root, "dist"), stdio: "inherit" });
if (zip.error || zip.status !== 0) throw new Error("Could not create ZIP. Install zip or copy the built dist folder instead.");
console.info(`Portable Edge build: ${archive}`);
console.info(`Register this authorized redirect URI once: https://${id}.chromiumapp.org/google-oauth`);
