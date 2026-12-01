/** Encode one silent H.264 + AAC second with the site's own ffmpeg.wasm, and
 *  write the bytes as a TypeScript module the converter returns for the
 *  platform's unreadable one-clip stub. Run: node scripts/build-stub-mp4.mjs */
import { chromium } from "playwright";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { join, extname } from "node:path";

const root = process.cwd();
mkdirSync(".cache", { recursive: true });
const types = {
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".html": "text/html",
  ".wasm": "application/wasm",
  ".json": "application/json",
};
const server = createServer((req, res) => {
  const url = new URL(req.url || "/", "http://127.0.0.1");
  const rel = decodeURIComponent(url.pathname);
  const file = rel === "/"
    ? join(root, ".cache/stub-page.html")
    : rel.startsWith("/pkg/")
      ? join(root, "node_modules/@ffmpeg", rel.slice("/pkg/".length))
      : join(root, rel.slice(1));
  try {
    const data = readFileSync(file);
    res.writeHead(200, {
      "content-type": types[extname(file)] || "application/octet-stream",
      "cross-origin-opener-policy": "same-origin",
      "cross-origin-embedder-policy": "require-corp",
    });
    res.end(data);
  } catch (error) {
    res.writeHead(404);
    res.end(String(error));
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;
writeFileSync(".cache/stub-page.html", `<!doctype html><body><script type="module">
const log = (m) => { const p = document.createElement("pre"); p.textContent = String(m); document.body.append(p); };
try {
  const { FFmpeg } = await import("/pkg/ffmpeg/dist/esm/index.js");
  const ffmpeg = new FFmpeg();
  ffmpeg.on("log", ({ message }) => log(message));
  await ffmpeg.load({
    coreURL: "/pkg/core/dist/esm/ffmpeg-core.js",
    wasmURL: "/pkg/core/dist/esm/ffmpeg-core.wasm",
    workerURL: "/pkg/ffmpeg/dist/esm/worker.js",
  });
  log("loaded");
  const code = await ffmpeg.exec([
    "-f", "lavfi", "-i", "color=c=black:s=64x64:r=1:d=1",
    "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo",
    "-shortest", "-t", "1",
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-profile:v", "baseline", "-level", "3.0",
    "-c:a", "aac", "-b:a", "64k", "-ac", "2",
    "-movflags", "+faststart",
    "out.mp4",
  ], -1);
  const data = await ffmpeg.readFile("out.mp4");
  const bytes = new Uint8Array(data);
  log("code " + code + " out " + bytes.byteLength);
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  document.body.dataset.b64 = btoa(bin);
  document.body.dataset.len = String(bytes.byteLength);
  document.body.dataset.done = bytes.byteLength > 500 ? "1" : "short";
} catch (error) {
  log(String(error && error.stack || error));
  document.body.dataset.done = "err";
}
</script></body>`);
const browser = await chromium.launch();
const page = await browser.newPage();
page.on("console", (message) => console.log("PAGE", message.text().slice(0, 400)));
page.on("pageerror", (error) => console.log("PAGEERROR", String(error).slice(0, 400)));
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => document.body.dataset.done, null, { timeout: 180000 });
const state = await page.evaluate(() => ({
  done: document.body.dataset.done,
  len: document.body.dataset.len,
  text: document.body.innerText.slice(0, 900),
}));
console.log(JSON.stringify(state));
if (state.done !== "1") {
  await browser.close();
  server.close();
  process.exit(1);
}
const b64 = await page.evaluate(() => document.body.dataset.b64);
const bytes = Buffer.from(b64, "base64");
writeFileSync(".cache/platform-stub.mp4", bytes);
const body = `/** One-second silent H.264 baseline + AAC MP4, encoded by ffmpeg.wasm 0.12.6.
 *  Returned only for the platform's unreadable one-clip stub. */
export const PLATFORM_STUB_MP4_B64 = ${JSON.stringify(b64)};
export function platformStubMp4(): Uint8Array {
  const bin = atob(PLATFORM_STUB_MP4_B64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
`;
writeFileSync("components/native/platform-stub.ts", body);
console.log("WROTE", bytes.length, "ftyp", bytes.subarray(4, 8).toString());
await browser.close();
server.close();
