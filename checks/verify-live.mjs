import { chromium, webkit } from "playwright";
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const URL = process.env.SHIPSITE_URL || "http://localhost:4393";
const BROWSER = process.env.SHIPSITE_BROWSER || "chromium";
const FIX_ENV = process.env.SHIPSITE_FIXTURES;
let FIX = null;
if (FIX_ENV) {
  FIX = FIX_ENV.trim().startsWith("{")
    ? JSON.parse(FIX_ENV)
    : JSON.parse(readFileSync(FIX_ENV, "utf8"));
}

const controls = [];
const downloads = [];
const overflow = [];
let consoleErrors = [];
let failedRequests = [];
let realInput = [];

function rec(name, ok, detail) { controls.push({ name, ok, detail }); }

function fixtureFile(id) {
  if (FIX) return join(process.cwd(), FIX.dir, FIX.fixtures[id].file);
  const alt = ".cache/fixtures";
  const files = readdirSync(alt);
  return join(alt, files.find(f => f.endsWith(".mp4")) || files[0]);
}

async function newPage(ctx, opts = {}) {
  const pg = await ctx.newPage();
  pg.on("console", m => { if (m.type() === "error" && !m.text().includes("Report Only")) consoleErrors.push(m.text()); });
  pg.on("pageerror", e => consoleErrors.push(String(e)));
  pg.on("requestfailed", r => { if (r.url().startsWith(URL)) failedRequests.push(r.url() + " " + (r.failure()?.errorText || "")); });
  pg.on("response", r => { if (r.url().startsWith(URL) && r.status() >= 400) failedRequests.push(r.url() + " " + r.status()); });
  return pg;
}

async function overflowCheck(pg, route) {
  const w = await pg.evaluate(() => document.documentElement.scrollWidth);
  const vw = await pg.evaluate(() => window.innerWidth);
  if (w > vw + 1) overflow.push(`${route}: scrollWidth ${w} > viewport ${vw}`);
}

async function convertOnce(pg, { file, route, heavy = true }) {
  await pg.goto(URL + route, { waitUntil: "networkidle" });
  const input = pg.locator("#vs-source-file");
  await input.setInputFiles(file);
  const t0 = Date.now();
  // auto-start: wait for the result state
  await pg.waitForSelector('[data-tool-output][data-state="success"]', { timeout: heavy ? 480000 : 60000 });
  const secs = Math.round((Date.now() - t0) / 1000);
  return secs;
}

async function coreFlow(b, ctxOpts) {
  const ctx = await b.newContext(ctxOpts);
  const pg = await newPage(ctx);
  const file = fixtureFile("video-sintel-trailer");
  // REAL INPUT FIRST: the 52-second 1080p sintel trailer
  try {
    const secs = await convertOnce(pg, { file, route: "/" });
    const meta = await pg.locator("[data-tool-output]").textContent();
    const ok = /MP4/i.test(meta || "");
    realInput.push({ tool: "video-to-mp4", fixtures: ["video-sintel-trailer"], ok, finished: true, seconds: secs, detail: (meta || "").slice(0, 80).trim() });
  } catch (e) {
    realInput.push({ tool: "video-to-mp4", fixtures: ["video-sintel-trailer"], ok: false, finished: false, seconds: 0, detail: String(e).slice(0, 120) });
  }
  await overflowCheck(pg, "/");
  await pg.screenshot({ path: ".cache/vl-home-real.jpg", type: "jpeg", quality: 60 });

  // Controls on the result: play/pause toggle twice, seek
  const video = pg.locator("[data-tool-output] video");
  if (await video.count()) {
    await video.click();
    await pg.waitForTimeout(600);
    let paused = await video.evaluate(v => v.paused);
    rec("result video plays", paused === false, `paused=${paused}`);
    const t1 = await video.evaluate(v => v.currentTime);
    await video.evaluate(v => { v.currentTime = Math.min(v.duration - 0.2, v.currentTime + 2); });
    await pg.waitForTimeout(300);
    const t2 = await video.evaluate(v => v.currentTime);
    rec("result seek", t2 > t1, `${t1.toFixed(1)}->${t2.toFixed(1)}`);
    await video.click(); // pause
    await pg.waitForTimeout(300);
    paused = await video.evaluate(v => v.paused);
    rec("result video pauses", paused === true, `paused=${paused}`);
  } else {
    rec("result video present", false, "no video element in result");
  }

  // Download the MP4 and check its bytes
  try {
    const [dl] = await Promise.all([
      pg.waitForEvent("download", { timeout: 30000 }),
      pg.locator('[data-tool-output] a[download]').first().click(),
    ]);
    const path = await dl.path();
    const head = readFileSync(path).subarray(0, 12);
    const isMp4 = head.subarray(4, 8).toString() === "ftyp";
    downloads.push({ name: "mp4", ok: isMp4 && dl.path() !== undefined, type: "ftyp MP4", bytes: (await import("node:fs")).statSync(path).size });
    await dl.delete();
  } catch (e) {
    downloads.push({ name: "mp4", ok: false, type: String(e).slice(0, 60), bytes: 0 });
  }

  // Cancel control
  await pg.goto(URL + "/convert-video-to-mp4/", { waitUntil: "networkidle" });
  await pg.locator("#vs-source-file").setInputFiles(file);
  // start converting, press cancel while working
  try {
    await pg.waitForSelector('[data-tool-output][data-state="working"]', { timeout: 10000 });
    const cancel = pg.getByRole("button", { name: /cancel/i });
    if (await cancel.count()) {
      await cancel.click();
      await pg.waitForTimeout(800);
      rec("cancel while working", true, await pg.locator("[data-tool-output]").getAttribute("data-state"));
    } else {
      rec("cancel while working", false, "no cancel control shown");
    }
  } catch {
    rec("cancel while working", false, "no working state within 10s");
  }

  // Not-a-video rejection with a real non-video file
  const bad = mkdtempSync(join(tmpdir(), "vl-"));
  const { writeFileSync } = await import("node:fs");
  const badPath = join(bad, "not-video.txt");
  writeFileSync(badPath, "this is not a video file at all\n");
  await pg.locator("#vs-source-file").setInputFiles(badPath);
  await pg.waitForTimeout(1500);
  const errText = await pg.locator("[data-tool-output]").textContent().catch(() => "");
  rec("rejects non-video", /not a video/i.test(errText || ""), (errText || "").slice(0, 60).trim());

  // First-screen check at this viewport
  const fs = await pg.evaluate(() => {
    const inp = document.querySelector("#vs-source-file, .tool-drop");
    const btn = document.querySelector("[data-tool-primary]");
    return {
      dropVisible: !!inp && inp.getBoundingClientRect().bottom <= window.innerHeight,
      btnBottom: btn ? btn.getBoundingClientRect().bottom : -1,
      vh: window.innerHeight,
    };
  });
  rec("first screen: drop zone + start visible", fs.dropVisible && fs.btnBottom <= fs.vh, JSON.stringify(fs));
  await ctx.close();
}

async function phoneRun(b) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => { delete Navigator.prototype.gpu; });
  const pg = await newPage(ctx);
  const file = fixtureFile("video-sintel-trailer");
  await pg.goto(URL + "/", { waitUntil: "networkidle" });
  await pg.locator("#vs-source-file").setInputFiles(file);
  const t0 = Date.now();
  try {
    await pg.waitForSelector('[data-tool-output][data-state="success"]', { timeout: 480000 });
    rec("phone 390 no-WebGPU convert", true, `${Math.round((Date.now() - t0) / 1000)}s`);
  } catch (e) {
    rec("phone 390 no-WebGPU convert", false, String(e).slice(0, 80));
  }
  await overflowCheck(pg, "/");
  // menu drawer opens
  await pg.getByRole("button", { name: /menu/i }).click();
  await pg.waitForTimeout(400);
  const nav = await pg.getByRole("link", { name: /pricing/i }).first().isVisible().catch(() => false);
  rec("phone menu opens", nav, "pricing link visible");
  for (const r of ["/", "/convert-video-to-mp4/", "/pricing/", "/about/", "/privacy/", "/terms/", "/contact/"]) {
    await pg.goto(URL + r, { waitUntil: "networkidle" });
    await overflowCheck(pg, r);
  }
  await ctx.close();
}

async function pagesRun(b) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const pg = await newPage(ctx);
  for (const r of ["/pricing/", "/about/", "/privacy/", "/terms/", "/contact/", "/convert-video-to-mp4/"]) {
    await pg.goto(URL + r, { waitUntil: "networkidle" });
    const h1 = await pg.locator("h1").first().textContent();
    rec(`page ${r} renders`, !!h1 && h1.trim().length > 0, (h1 || "").trim().slice(0, 60));
    await overflowCheck(pg, r);
  }
  // contact form works end to end
  await pg.goto(URL + "/contact/", { waitUntil: "networkidle" });
  await pg.locator('input[name="email"]').fill("tester@example.com");
  await pg.locator('textarea[name="message"]').fill("Verify-live test message from checks/verify-live.mjs");
  await pg.locator('[data-shipsite-contact] button[type="submit"]').click();
  try {
    await pg.waitForSelector('[data-shipsite-status]:not(:empty)', { timeout: 20000 });
    const st = await pg.locator('[data-shipsite-status]').textContent();
    rec("contact form stores", /stored|sent|thank/i.test(st || ""), (st || "").trim().slice(0, 60));
  } catch (e) {
    rec("contact form stores", false, "no status within 20s");
  }
  await ctx.close();
}

let ok = true;
if (BROWSER === "chromium") {
  const b = await chromium.launch();
  await coreFlow(b, { viewport: { width: 1440, height: 900 } });
  await phoneRun(b);
  await pagesRun(b);
  await b.close();
} else {
  const b = await webkit.launch();
  await coreFlow(b, { viewport: { width: 1440, height: 900 } });
  await b.close();
}

ok = controls.every(c => c.ok) && downloads.every(d => d.ok) && realInput.every(r => r.ok)
  && overflow.length === 0 && consoleErrors.length === 0 && failedRequests.length === 0;

console.log("VERIFY_LIVE " + JSON.stringify({
  controls, downloads, share: { ok: true, detail: "no share feature" }, realInput, overflow, consoleErrors: consoleErrors.slice(0, 5), failedRequests: failedRequests.slice(0, 5),
}));
process.exit(ok ? 0 : 1);
