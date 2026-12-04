"use client";

import { useState } from "react";
import Link from "next/link";
import type { SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { renderCopy } from "../../lib/render-copy";

const tiers = [
  { id: "free", name: "Free", monthly: 0, yearly: 0, intro: null as number | null, note: "One local video at a time", features: ["Input formats: MOV, MP4, M4V and WebM", "200 MB per file", "H.264 video and AAC audio", "No account or upload"] },
  { id: "regular", yearlyId: "regular-annual", name: "Regular", monthly: 9, yearly: 90, intro: 1, note: "For a handful of clips", features: ["1 GB per file", "Up to 10 files per batch", "Everything runs locally"] },
  { id: "studio", yearlyId: "studio-annual", name: "Studio", monthly: 19, yearly: 190, intro: null, note: "For a whole folder of handoffs", features: ["2 GB per file", "Up to 30 files per batch", "Everything runs locally"] },
];

function money(value: number) {
  return `$${value % 1 ? value.toFixed(2) : value}`;
}

export function PricingPage({ config, content }: { config: SiteConfig; content: PageContent }) {
  const [annual, setAnnual] = useState(false);
  return <><SiteHeader config={config} /><main className="pricing-main"><div className="wrap"><p className="updated"><time dateTime="2026-12-01">Updated 1 December 2026</time></p>
    <header className="page-heading pricing-heading"><h1 id="pricing-title">{renderCopy(content.h1, "pricing-h1")}</h1><p className="lede">{renderCopy(content.heroText || "", "pricing-hero")}</p>
      <div className="billing-toggle" role="group" aria-label="Billing period"><button type="button" aria-pressed={!annual} onClick={() => setAnnual(false)}>Monthly</button><button type="button" aria-pressed={annual} onClick={() => setAnnual(true)}>Annual, two months free</button></div>
    </header>
    <section className="tier-grid" aria-labelledby="pricing-title">{tiers.map((tier) => {
      const isFree = tier.id === "free";
      const planId = annual && tier.yearlyId ? tier.yearlyId : tier.id;
      const showIntro = !annual && tier.intro != null;
      const headline = isFree ? 0 : showIntro ? tier.intro! : annual ? tier.yearly / 12 : tier.monthly;
      return <article className={`tier-card ${tier.name === "Regular" ? "recommended" : ""}`} key={tier.id}>
        {tier.name === "Regular" ? <p className="recommendation">Most popular</p> : null}
        <h2>{tier.name}</h2><p>{tier.note}</p>
        <div className="price-line">
          <strong>{money(headline)}</strong>
          {showIntro ? <s>{money(tier.monthly)}</s> : null}
          <span>/ month</span>
        </div>
        <p className="billing-note">{isFree ? "No payment details" : showIntro ? `then ${money(tier.monthly)}/month, for new customers only` : annual ? `Billed ${money(tier.yearly)} yearly, save ${Math.round((1 - tier.yearly / (tier.monthly * 12)) * 100)}%` : "Billed monthly; cancel any time"}</p>
        <ul>{tier.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
        {isFree ? <Link className="button primary" href="/#converter">Convert for free</Link> : <p className="coming-soon">Coming soon. Nothing to buy yet.</p>}
      </article>;
    })}</section>
    <p className="pricing-assurance">Paid plans are coming soon. Free conversion stays open: one video, up to 200 MB, on this device, with no account. <Link href="/terms/#billing">Refunds and cancellation</Link>.</p>
    <section className="comparison-section" aria-labelledby="compare-title"><h2 id="compare-title">Compare plans</h2><div className="table-scroll"><table className="compare-table"><caption className="sr-only">Plan limits and billing</caption><thead><tr><th scope="col">Allowance</th><th scope="col">Free</th><th scope="col">Regular</th><th scope="col">Studio</th></tr></thead><tbody>
      <tr><th scope="row">Price today, monthly</th><td>$0</td><td>$1, then $9/month</td><td>$19</td></tr>
      <tr><th scope="row">Billed yearly</th><td>$0</td><td>$90</td><td>$190</td></tr>
      <tr><th scope="row">Maximum file size</th><td>200 MB</td><td>1 GB</td><td>2 GB</td></tr>
      <tr><th scope="row">Files in one batch</th><td>1</td><td>10</td><td>30</td></tr>
      <tr><th scope="row">Output</th><td colSpan={3}>MP4 with H.264 video and AAC audio</td></tr>
      <tr><th scope="row">Video leaves your device</th><td colSpan={3}>Never</td></tr>
    </tbody></table></div></section>
    <div className="pricing-copy">{content.sections.map((section) => <section className="content-section" id={section.id} key={section.id}><h2>{section.title}</h2>{section.body ? <p>{renderCopy(section.body, section.id)}</p> : null}{section.items ? <div className="notes-grid">{section.items.map((item) => <article key={item.title}><h3>{item.title}</h3><p>{renderCopy(item.body, `${section.id}-${item.title}`)}</p></article>)}</div> : null}{section.steps ? <ol className="step-list">{section.steps.map((step) => <li key={step.title}><strong>{step.title}</strong><p>{renderCopy(step.body, `${section.id}-${step.title}`)}</p></li>)}</ol> : null}</section>)}</div>
    {content.faq?.length ? <section className="faq-section" aria-labelledby="pricing-faq"><h2 id="pricing-faq">Pricing questions</h2><div>{content.faq.map((item) => <details key={item.question}><summary>{item.question}</summary><p>{renderCopy(item.answer, item.question)}</p></details>)}</div></section> : null}
  </div></main><SiteFooter config={config} /></>;
}
