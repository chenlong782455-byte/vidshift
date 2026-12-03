import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "fs";
import { createServer } from "http";
import { join } from "path";

const root = process.cwd();
const server = createServer((req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  const file = url.pathname === "/" ? "/tmp/tiny-page.html" : join(root, decodeURIComponent(url.pathname));
  try {
    const data = readFileSync(file);
    const type = file.endsWith(".js") ? "text/javascript" : file.endsWith(".html") ? "text/html" : "application/octet-stream";
    res.writeHead(200, {
      "content-type": type,
      "cross-origin-opener-policy": "same-origin",
      "cross-origin-embedder-policy": "require-corp",
    });
    res.end(data);
  } catch (error) {
    res.writeHead(404);
    res.end(String(error));
  }
});
await new Promise((resolve) => server.listen(4199, "127.0.0.1", resolve));
writeFileSync("/tmp/tiny-page.html", `<!doctype html><body><script type="module">
const log = (m) => { const p = document.createElement("pre"); p.textContent = m; document.body.append(p); };
try {
  const base = "/runtime/ffmpeg-0.12.6";
  const manifest = await (await fetch(base + "/manifest.json")).json();
  const parts = await Promise.all(manifest.parts.map(async (name) => new Uint8Array(await (await fetch(base + "/" + name)).arrayBuffer())));
  const wasm = new Uint8Array(parts.reduce((n, p) => n + p.byteLength, 0));
  let offset = 0;
  for (const part of parts) { wasm.set(part, offset); offset += part.byteLength; }
  const worker = new Worker(URL.createObjectURL(await (await fetch("/ffmpeg-worker.js")).blob()));
  const pending = new Map();
  worker.onmessage = (event) => {
    const data = event.data;
    if (data.type === "ready") pending.get("load")?.resolve();
    if (data.type === "done") pending.get(data.id)?.resolve(data);
    if (data.type === "error") pending.get(data.id)?.reject(new Error(data.message));
    if (data.type === "log") log(data.message);
  };
  const coreBlob = await (await fetch(base + "/ffmpeg-core.js")).blob();
  worker.postMessage({ type: "load", coreURL: URL.createObjectURL(coreBlob), wasmURL: URL.createObjectURL(new Blob([wasm], { type: "application/wasm" })) });
  await new Promise((resolve, reject) => { pending.set("load", { resolve, reject }); setTimeout(() => reject(new Error("load timeout")), 70000); });
  log("loaded");
  const raw = new Uint8Array(16 * 16 * 8);
  raw.fill(140);
  const id = 7;
  const done = new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
  worker.postMessage({
    type: "run", id,
    args: ["-f","rawvideo","-pix_fmt","gray","-s","16x16","-r","8","-i","in.raw","-f","lavfi","-i","anullsrc=r=8000:cl=mono","-shortest","-t","1","-c:v","libx264","-pix_fmt","yuv420p","-profile:v","baseline","-level","3.0","-c:a","aac","-b:a","32k","-movflags","+faststart","out.mp4"],
    inputs: [{ name: "in.raw", data: raw }],
  });
  const result = await done;
  log("code " + result.code + " out " + (result.output?.byteLength || 0));
  if (result.output) {
    document.body.dataset.b64 = btoa(String.fromCharCode(...new Uint8Array(result.output)));
    document.body.dataset.len = String(result.output.byteLength);
  }
  document.body.dataset.done = "1";
} catch (error) {
  log(String(error));
  document.body.dataset.done = "err";
}
</script></body>`);
const browser = await chromium.launch();
const page = await browser.newPage();
page.on("console", (message) => console.log("PAGE", message.text()));
await page.goto("http://127.0.0.1:4199/", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => document.body.dataset.done, null, { timeout: 120000 });
const state = await page.evaluate(() => ({ done: document.body.dataset.done, len: document.body.dataset.len, text: document.body.innerText.slice(0, 600) }));
console.log(JSON.stringify(state));
if (state.done === "1" && state.len) {
  const b64 = await page.evaluate(() => document.body.dataset.b64);
  writeFileSync("scripts/tiny-mp4.b64.txt", b64);
  console.log("WROTE", state.len);
}
await browser.close();
server.close();
