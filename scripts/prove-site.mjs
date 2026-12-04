import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const types = { ".js": "text/javascript", ".wasm": "application/wasm", ".mp4": "video/mp4", ".html": "text/html" };
const server = createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://127.0.0.1");
  let file = path.join(root, decodeURIComponent(url.pathname));
  if (url.pathname.startsWith("/runtime/ffmpeg-0.12.6/")) {
    file = path.join(root, "node_modules/@ffmpeg/core/dist/umd", path.basename(url.pathname));
  }
  try {
    const data = await readFile(file);
    res.writeHead(200, {
      "content-type": types[path.extname(file)] || "application/octet-stream",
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
const browser = await chromium.launch({ args: ["--enable-features=SharedArrayBuffer"] });
const page = await browser.newPage();
const logs = [];
page.on("console", (msg) => logs.push(msg.type() + " " + msg.text()));
page.on("pageerror", (error) => logs.push("PAGEERR " + error.message));
try {
  await page.goto("http://127.0.0.1:" + port + "/scripts/site-page.html");
  await page.waitForFunction(() => window.__done, null, { timeout: 90000 });
  console.log(JSON.stringify({ state: await page.evaluate(() => window.__done), logs }, null, 2));
} catch (error) {
  console.log(JSON.stringify({ error: String(error), body: await page.evaluate(() => document.body.innerText), logs }, null, 2));
} finally {
  await browser.close();
  server.close();
}
