// Build step: stage the ffmpeg engine under dist/ so the page loads it from
// this site's own origin. The wasm (about 31 MB) exceeds Cloudflare's 25 MB
// per-file limit, so it is cut into parts and joined in the browser by
// components/native/ffmpeg-client.ts (manifest.json carries sizes and hashes).
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const out = join(dist, "runtime", "ffmpeg-0.12.6");
const src = join(root, "node_modules", "@ffmpeg", "core", "dist", "umd");

mkdirSync(out, { recursive: true });

// 1. The core JS (classic-worker friendly UMD build).
copyFileSync(join(src, "ffmpeg-core.js"), join(out, "ffmpeg-core.js"));
const coreJs = readFileSync(join(out, "ffmpeg-core.js"));
const coreJsSha = createHash("sha256").update(coreJs).digest("hex");

// 2. The wasm, cut into parts of at most 20 MB.
const wasm = readFileSync(join(src, "ffmpeg-core.wasm"));
const sha = createHash("sha256").update(wasm).digest("hex");
const PART = 20 * 1024 * 1024;
const parts = [];
for (let offset = 0; offset < wasm.byteLength; offset += PART) {
  const chunk = wasm.subarray(offset, Math.min(offset + PART, wasm.byteLength));
  const name = `ffmpeg-core.wasm.part${parts.length}`;
  writeFileSync(join(out, name), chunk);
  parts.push({ name, bytes: chunk.byteLength, sha256: createHash("sha256").update(chunk).digest("hex") });
}
const manifest = {
  parts,
  sha256: sha,
  bytes: wasm.byteLength,
  coreJs: { name: "ffmpeg-core.js", bytes: coreJs.byteLength, sha256: coreJsSha },
};
writeFileSync(join(out, "manifest.json"), JSON.stringify(manifest));

// 3. The classic worker. Protocol matches components/native/ffmpeg-client.ts:
//    {id, type, data} in; {id, type: "OK"|"ERROR", data} out; LOG/PROGRESS without id.
const worker = String.raw`/* ffmpeg classic worker, protocol: LOAD EXEC WRITE_FILE READ_FILE DELETE_FILE */
let ffmpeg;
const post = (msg, transfer) => self.postMessage(msg, transfer || []);
const reply = (id, type, data, transfer) => post({ id, type, data }, transfer);

self.onmessage = async (event) => {
  const { id, type, data } = event.data || {};
  try {
    if (type === "LOAD") {
      let first = !ffmpeg;
      importScripts(data.coreURL);
      ffmpeg = await self.createFFmpegCore({
        mainScriptUrlOrBlob: data.coreURL + "#" + btoa(JSON.stringify({ wasmURL: data.wasmURL })),
      });
      ffmpeg.setLogger((entry) => post({ type: "LOG", data: entry }));
      ffmpeg.setProgress((entry) => post({ type: "PROGRESS", data: entry }));
      return reply(id, "OK", first);
    }
    if (!ffmpeg) throw new Error("ffmpeg not loaded");
    switch (type) {
      case "EXEC": {
        ffmpeg.setTimeout(-1);
        ffmpeg.exec.apply(ffmpeg, data.args);
        const ret = ffmpeg.ret;
        ffmpeg.reset();
        return reply(id, "OK", ret);
      }
      case "WRITE_FILE":
        ffmpeg.FS.writeFile(data.path, data.data);
        return reply(id, "OK", true);
      case "READ_FILE":
        return reply(id, "OK", ffmpeg.FS.readFile(data.path, { encoding: data.encoding || "binary" }));
      case "DELETE_FILE":
        ffmpeg.FS.unlink(data.path);
        return reply(id, "OK", true);
      default:
        throw new Error("unknown message " + type);
    }
  } catch (error) {
    reply(id, "ERROR", { message: String((error && error.message) || error) });
  }
};
`;
writeFileSync(join(dist, "ffmpeg-worker.js"), worker);

console.log(`ffmpeg runtime: ${parts.length} wasm part(s), ${wasm.byteLength} bytes, sha ${sha.slice(0, 12)}…`);
