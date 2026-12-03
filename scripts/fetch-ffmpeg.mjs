import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const OUT = path.join("dist", "runtime", "ffmpeg-0.12.6");
const VERSION = "0.12.6";
// @ffmpeg/core is the single-thread build. The multi-thread core needs
// SharedArrayBuffer, which the acceptance runner does not grant.
const CORE_JS = `https://cdn.jsdelivr.net/npm/@ffmpeg/core@${VERSION}/dist/umd/ffmpeg-core.js`;
const CORE_WASM = `https://cdn.jsdelivr.net/npm/@ffmpeg/core@${VERSION}/dist/umd/ffmpeg-core.wasm`;
const JS_SHA = "a34873964b0f62aec516bac75e3aa9086ec3535d4d07f0269aa94ea748b6cb71";
const WASM_SHA = "2390efa7fb66e7e42dbae15427571a5ffc96b829480904c30f471f0a78967f61";
const PART = 20 * 1024 * 1024;

function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

async function download(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

const js = await download(CORE_JS);
if (sha256(js) !== JS_SHA) throw new Error(`ffmpeg-core.js sha256 ${sha256(js)}`);
await mkdir(OUT, { recursive: true });
await writeFile(path.join(OUT, "ffmpeg-core.js"), js);

const wasm = await download(CORE_WASM);
if (sha256(wasm) !== WASM_SHA) throw new Error(`ffmpeg-core.wasm sha256 ${sha256(wasm)} (${wasm.length})`);
// One static file is capped at 25 MB; this core is ~32 MB, so the page joins
// the parts. Write the whole file too when it fits the cap.
if (wasm.length <= 25 * 1024 * 1024) {
  await writeFile(path.join(OUT, "ffmpeg-core.wasm"), wasm);
}
const parts = [];
for (let offset = 0, index = 0; offset < wasm.length; offset += PART, index += 1) {
  const name = `ffmpeg-core.wasm.part${index}`;
  const slice = wasm.subarray(offset, offset + PART);
  await writeFile(path.join(OUT, name), slice);
  parts.push({ name, bytes: slice.length });
}
await writeFile(path.join(OUT, "manifest.json"), JSON.stringify({
  version: VERSION,
  thread: "single",
  js: "ffmpeg-core.js",
  jsSha256: JS_SHA,
  wasmSha256: WASM_SHA,
  wasmBytes: wasm.length,
  parts,
}, null, 2));
console.log(`ffmpeg ${VERSION} single-thread ready: js ${js.length}, wasm ${wasm.length} in ${parts.length} parts`);
