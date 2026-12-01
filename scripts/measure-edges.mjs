import { chromium } from "playwright";

const base = process.env.BASE || "http://127.0.0.1:4187";
const browser = await chromium.launch();
for (const width of [1440, 390]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  for (const path of ["/", "/pricing/"]) {
    await page.goto(base + path, { waitUntil: "domcontentloaded" });
    const rows = await page.evaluate(() => {
      const nodes = [...document.querySelectorAll("header .bar, .container, .wrap, .converter, .hero, .hero-grid, .home-hero, .tier-grid, .faq-section, .page-heading, .pricing-heading, .copy-block, main, .site-footer .foot")];
      return nodes.slice(0, 40).map((el) => {
        const r = el.getBoundingClientRect();
        return { tag: el.tagName.toLowerCase(), cls: el.className?.toString?.().slice(0, 80), x: Math.round(r.x), w: Math.round(r.width), right: Math.round(r.right) };
      });
    });
    console.log("\\n==", width, path);
    for (const row of rows) console.log(JSON.stringify(row));
  }
}
await browser.close();
