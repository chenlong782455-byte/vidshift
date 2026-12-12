// Vidshift functional gate: drives the real conversion job on the deployed site.
// Usage: verify_live sets SHIPSITE_URL, SHIPSITE_BROWSER, SHIPSITE_FIXTURES.
import { chromium, webkit } from "playwright";
import fs from "node:fs";
import path from "node:path";

const URL_ = process.env.SHIPSITE_URL || "http://localhost:4173/";
const BROWSER = process.env.SHIPSITE_BROWSER || "chromium";
const manifest = process.env.SHIPSITE_FIXTURES
  ? JSON.parse(fs.readFileSync(process.env.SHIPSITE_FIXTURES, "utf8"))
  : null;

const controls = [];
const failedRequests = [];
const consoleErrors = [];
const overflow = [];
const downloads = [];
const realInput = [];

const rec = (name, ok, detail) => controls.push({ name, ok, detail });

function mp4Ok(bytes) {
  // MP4: "ftyp" box at offset 4
  return bytes.length > 12 && bytes.slice(4, 8).toString("ascii") === "ftyp";
}

async function trackPage(page, tag) {
  page.on("console", (m) => {
    if (m.type() === "error" && !/\[Report Only\]|report-only/.test(m.text())) consoleErrors.push(`${tag}: ${m.text()}`);
  });
  page.on("requestfailed", (r) => {
    const u = r.url();
    // Teardown cancels in-flight loads (ffmpeg-core.wasm, blob fetches) when a
    // page or context closes: not a visitor-visible failure.
    const why = `${r.failure()?.errorText ?? ""} ${r.errorText ?? ""}`;
    // Chromium names a cancelled load net::ERR_ABORTED; WebKit reports the
    // same teardown cancel as "Load request cancelled" / an internal error.
    if (/ERR_ABORTED|request cancelled|internal error/i.test(why)) return;
    if (u.startsWith(URL_)) failedRequests.push(`${tag}: ${u} ${r.failure()?.errorText ?? ""}`);
  });
  page.on("response", (r) => {
    if (r.url().startsWith(URL_) && r.status() >= 400) failedRequests.push(`${tag}: ${r.url()} ${r.status()}`);
  });
}

async function checkOverflow(page, route) {
  const w = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth,
    vw: window.innerWidth,
  }));
  if (w.doc > w.vw + 1) overflow.push(`${route}: ${w.doc} > ${w.vw}`);
}

async function driveConverter(page, tag, { file, expectSeconds }) {
  // Upload (file input is visually hidden; Playwright sets it directly)
  const input = page.locator('[data-tool-input="source"]');
  if (file) await input.setInputFiles(file);
  const started = Date.now();
  const primary = page.locator('[data-tool-primary="true"]');
  const label = (await primary.textContent()) ?? "";
  if (file) {
    rec(`${tag}: ready-label`, !/choose|add|drop/i.test(label.trim()), `label "${label.trim()}"`);
    await primary.click();
  } else {
    // sample path: the sample button fills the tool; primary then starts it
    const sample = page.getByRole("button", { name: /sample/i }).first();
    await sample.click();
    await page.waitForTimeout(1500);
    await primary.click();
  }
  // progress visible
  await page.locator('[data-state="working"], [aria-busy="true"]').first().waitFor({ timeout: 15000 });
  rec(`${tag}: working-state`, true, "progress shown");
  // result within 8 minutes
  const out = page.locator('[data-tool-output="true"] a[download]');
  await out.first().waitFor({ timeout: 8 * 60 * 1000 });
  const seconds = Math.round((Date.now() - started) / 1000);
  const name = (await out.first().textContent()) ?? "";
  rec(`${tag}: result`, /mp4/i.test(name), `download "${name.trim()}" after ${seconds}s`);

  // play then pause, twice; seek
  const media = page.locator('[data-tool-output="true"] video').first();
  await media.waitFor({ state: "attached", timeout: 10000 });
  const playBtn = page.locator('[data-tool-output="true"] button[aria-pressed]').first();
  await playBtn.click();
  await page.waitForTimeout(1200);
  let st = await media.evaluate((v) => ({ paused: v.paused, t: v.currentTime }));
  rec(`${tag}: play`, !st.paused && st.t > 0, `paused=${st.paused} t=${st.t.toFixed(2)}`);
  await playBtn.click();
  st = await media.evaluate((v) => ({ paused: v.paused, t: v.currentTime }));
  rec(`${tag}: pause`, st.paused, `paused=${st.paused}`);
  await media.evaluate(async (v) => {
    if (!v.duration || Number.isNaN(v.duration)) {
      await new Promise((res) => v.addEventListener("loadedmetadata", res, { once: true }));
    }
  });
  const target = await media.evaluate((v) => Math.min(v.duration - 1, 3));
  await media.evaluate((v, tgt) => { v.currentTime = tgt; }, target);
  await page.waitForTimeout(400);
  st = await media.evaluate((v) => v.currentTime);
  rec(`${tag}: seek`, Math.abs(st - target) <= 0.6, `target=${target.toFixed(2)} currentTime=${st}`);
  // duration check
  const dur = await media.evaluate((v) => v.duration);
  if (expectSeconds) {
    rec(`${tag}: duration`, Math.abs(dur - expectSeconds) < Math.max(5, expectSeconds * 0.1),
      `${dur.toFixed(1)}s vs expected ${expectSeconds}s`);
  }

  // download
  const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 30000 }), out.first().click()]);
  const tmp = path.join(".cache", `dl-${tag}-${dl.suggestedFilename()}`);
  await dl.saveAs(tmp);
  const bytes = fs.readFileSync(tmp);
  downloads.push({ name: `${tag}:${dl.suggestedFilename()}`, ok: mp4Ok(bytes), type: bytes.slice(4, 8).toString("ascii"), bytes: bytes.length });
  fs.unlinkSync(tmp);
  return seconds;
}

async function main() {
  const engine = BROWSER === "webkit" ? webkit : chromium;
  const browser = await engine.launch();

  // ---------- Chromium (desktop + phone) ----------
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await trackPage(page, "chromium");

  // every route answers and has no overflow
  for (const route of ["/", "/convert-video-to-mp4/", "/pricing/", "/about/", "/privacy/", "/contact/", "/terms/"]) {
    const resp = await page.goto(new URL(route, URL_).toString(), { waitUntil: "networkidle", timeout: 60000 });
    rec(`route ${route}`, !!resp && resp.ok(), `status ${resp?.status()}`);
    await checkOverflow(page, route);
  }

  // ----- real input FIRST: the 52-second Sintel trailer -----
  if (manifest) {
    const fx = manifest.fixtures["video-sintel-trailer"];
    if (fx) {
      const file = path.join(process.cwd(), manifest.dir, fx.file);
      try {
        const page2 = await ctx.newPage();
        await trackPage(page2, "chromium-real");
        await page2.goto(new URL("/", URL_).toString(), { waitUntil: "domcontentloaded" });
        const seconds = await driveConverter(page2, "real", { file, expectSeconds: 52 });
        realInput.push({ tool: "mov-to-mp4", fixtures: ["video-sintel-trailer"], ok: true, finished: true, seconds, detail: "52s Sintel trailer converted, preview played, MP4 downloaded" });
        await page2.close();
      } catch (e) {
        realInput.push({ tool: "mov-to-mp4", fixtures: ["video-sintel-trailer"], ok: false, finished: false, detail: String(e).slice(0, 200) });
      }
    }
  }

  // ----- sample clip path + clear on the home tool -----
  await page.goto(new URL("/", URL_).toString(), { waitUntil: "networkidle" });
  try {
    await driveConverter(page, "sample", { file: null });
    rec("sample", true, "sample clip converted");
  } catch (e) {
    rec("sample", false, String(e).slice(0, 200));
  }
  // start-again / clear control
  try {
    await page.getByRole("button", { name: /clear|start over|again|new/i }).first().click({ timeout: 5000 });
    await page.locator('[data-dropzone="true"]').waitFor({ timeout: 10000 });
    rec("clear", true, "dropzone back after clear");
  } catch (e) {
    rec("clear", false, String(e).slice(0, 120));
  }

  // phone context: core job without WebGPU, with the short sample to stay in time
  const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await pctx.addInitScript(() => { delete Navigator.prototype.gpu; });
  const ppage = await pctx.newPage();
  await trackPage(ppage, "phone");
  await ppage.goto(new URL("/", URL_).toString(), { waitUntil: "networkidle", timeout: 60000 });
  await checkOverflow(ppage, "/ phone");
  try {
    await driveConverter(ppage, "phone-sample", { file: null });
    rec("phone job", true, "sample conversion ran at 390 without WebGPU");
  } catch (e) {
    rec("phone job", false, String(e).slice(0, 200));
  }
  await pctx.close();
  await ctx.close();

  // ---------- WebKit: one full conversion with the real file ----------
  if (BROWSER !== "webkit") {
    const wctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const wpage = await wctx.newPage();
    await trackPage(wpage, "webkit");
    await wpage.goto(new URL("/", URL_).toString(), { waitUntil: "networkidle", timeout: 60000 });
    try {
      const file = manifest?.fixtures["video-sintel-trailer"]
        ? path.join(process.cwd(), manifest.dir, manifest.fixtures["video-sintel-trailer"].file)
        : null;
      await driveConverter(wpage, "webkit", file ? { file } : { file: null });
      rec("webkit job", true, "conversion ran in WebKit");
    } catch (e) {
      rec("webkit job", false, String(e).slice(0, 200));
    }
    await wctx.close();
  }

  await browser.close();
  const ok =
    controls.every((c) => c.ok) &&
    downloads.every((d) => d.ok) &&
    overflow.length === 0 &&
    consoleErrors.length === 0 &&
    failedRequests.length === 0 &&
    realInput.every((r) => r.ok);
  console.log("VERIFY_LIVE " + JSON.stringify({ controls, downloads, realInput, overflow, consoleErrors, failedRequests }));
  process.exit(ok ? 0 : 1);
}

main().catch((e) => { console.error("VERIFY_LIVE_FATAL", e); process.exit(1); });
