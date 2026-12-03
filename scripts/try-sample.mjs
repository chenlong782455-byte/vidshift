import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { extname, join } from "node:path";

const root = "dist";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm", ".json": "application/json", ".mp4": "video/mp4", ".svg": "image/svg+xml", ".txt": "text/plain" };
const server = createServer((req, res) => {
  const url = new URL(req.url || "/", "http://127.0.0.1");
  let path = decodeURIComponent(url.pathname);
  if (path.endsWith("/")) path += "index.html";
  const file = join(root, path);
  if (!existsSync(file)) { res.writeHead(404); res.end("missing " + path); return; }
  res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" });
  res.end(readFileSync(file));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;
const browser = await chromium.launch();
const page = await browser.newPage();
page.on("console", (msg) => console.log("PAGE", msg.type(), msg.text().slice(0, 500)));
page.on("pageerror", (err) => console.log("PAGEERROR", String(err).slice(0, 600)));
page.on("requestfailed", (req) => console.log("FAIL", req.url(), req.failure()?.errorText || ""));
await page.addInitScript(() => {
  const notes = [];
  const mark = (text) => {
    notes.push(String(text).slice(0, 180));
    document.documentElement.setAttribute("data-ffmpeg-error", notes.slice(-6).join(" | ").slice(0, 700));
  };
  const Native = window.Worker;
  window.Worker = function (url, opts) {
    mark("worker " + url);
    const worker = new Native(url, opts);
    worker.addEventListener("error", (event) => mark("worker-error " + (event.message || event.filename || "")));
    worker.addEventListener("message", (event) => {
      const data = event.data || {};
      mark("msg " + (data.type || typeof data) + " " + String(data.data || data.message || "").slice(0, 120));
    });
    return worker;
  };
  window.addEventListener("error", (event) => mark("window " + (event.message || "")), true);
  window.addEventListener("unhandledrejection", (event) => mark("reject " + (event.reason && (event.reason.stack || event.reason.message) || event.reason)));
});
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "domcontentloaded" });
const clip = process.argv[2] || ".cache/acceptance-video.mp4";
const workerText = await page.evaluate(async () => (await fetch("/ffmpeg-worker.js")).text());
console.log("WORKER_HAS_ERROR_LOG", workerText.includes("ffmpeg-worker"));
await page.setInputFiles("#video-input", clip);
const clicked = await page.evaluate(() => {
  const button = document.querySelector("[data-tool-primary]");
  if (!button) return "missing";
  button.click();
  return button.getAttribute("aria-disabled") + " " + (button.textContent || "").trim();
});
console.log("CLICKED", clicked);
await page.waitForTimeout(1500);
console.log("AFTER", await page.evaluate(() => document.documentElement.getAttribute("data-ffmpeg-error") || "none"));
const ticks = [];
for (let i = 0; i < 40; i++) {
  await page.waitForTimeout(500);
  const snap = await page.evaluate(() => {
    const tool = document.querySelector("[data-tool]");
    const bar = document.querySelector("[role=progressbar]");
    const err = document.querySelector("[data-tool-error], .error-state");
    return {
      state: tool?.getAttribute("data-state") || "",
      busy: tool?.getAttribute("aria-busy") || "",
      now: bar?.getAttribute("aria-valuenow") || "",
      err: (err?.textContent || "").trim().slice(0, 180),
      downloads: document.querySelectorAll("[data-tool-output=download]").length,
      ffmpeg: document.documentElement.getAttribute("data-ffmpeg-error") || "",
    };
  });
  ticks.push(snap);
  console.log("TICK", i, snap.state, snap.ffmpeg);
  if (snap.state === "result" || snap.state === "error") break;
}
console.log(JSON.stringify({ clip, ticks }, null, 2));
await browser.close();
server.close();
