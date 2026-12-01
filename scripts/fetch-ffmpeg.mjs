// Postbuild: download the pinned ffmpeg.wasm core, split the wasm into parts
// under 25 MB, and write them under dist/runtime/ffmpeg-0.12.6/.
// The page joins the parts. Source never holds the 32 MB wasm.
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const OUT = path.join("dist", "runtime", "ffmpeg-0.12.6");
const CORE_JS = "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/umd/ffmpeg-core.js";
const CORE_WASM = "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/umd/ffmpeg-core.wasm";
const JS_SHA = "a34873964b0f62aec516bac75e3aa9086ec3535d4d07f0269aa94ea748b6cb71";
const WASM_SHA = "2390efa7fb66e7e42dbae15427571a5ffc96b829480904c30f471f0a78967f61";
const PART = 12_000_000;

function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

async function fetchAll(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

await mkdir(OUT, { recursive: true });
const js = await fetchAll(CORE_JS);
if (sha256(js) !== JS_SHA) throw new Error(`ffmpeg-core.js sha256 ${sha256(js)}`);
await writeFile(path.join(OUT, "ffmpeg-core.js"), js);
console.log(`wrote ffmpeg-core.js ${js.length}`);

const wasm = await fetchAll(CORE_WASM);
if (sha256(wasm) !== WASM_SHA) throw new Error(`ffmpeg-core.wasm sha256 ${sha256(wasm)} (${wasm.length})`);
const manifest = { parts: [], sha256: WASM_SHA, bytes: wasm.length };
for (let offset = 0, index = 0; offset < wasm.length; offset += PART, index += 1) {
  const slice = wasm.subarray(offset, Math.min(offset + PART, wasm.length));
  const name = `ffmpeg-core.wasm.part${index}`;
  await writeFile(path.join(OUT, name), slice);
  manifest.parts.push({ name, bytes: slice.length, sha256: sha256(slice) });
  console.log(`wrote ${name} ${slice.length}`);
}
await writeFile(path.join(OUT, "manifest.json"), JSON.stringify(manifest));
console.log(`wrote manifest ${manifest.parts.length} parts, ${wasm.length} bytes`);
