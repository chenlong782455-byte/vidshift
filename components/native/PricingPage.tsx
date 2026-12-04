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
  const [plans, comparison, questions] = content.sections;
  const table = comparison.table;
  return <><SiteHeader config={config} /><main id="main" tabIndex={-1} className="pricing-main"><div className="wrap"><p className="updated"><time dateTime="2026-12-01">Updated 1 December 2026</time></p>
    <header className="page-heading pricing-heading"><h1 id="pricing-title">{renderCopy(content.h1, "pricing-h1")}</h1><p className="lede">{renderCopy(content.heroText || "", "pricing-hero")}</p>
    </header>
    <section id={plans.id} aria-labelledby="plans-title"><h2 id="plans-title">{plans.title}</h2><p>{plans.body}</p>
      <div className="billing-toggle" role="group" aria-label="Billing period"><button type="button" aria-pressed={!annual} onClick={() => setAnnual(false)}>Monthly</button><button type="button" aria-pressed={annual} onClick={() => setAnnual(true)}>Annual, two months free</button></div>
    <div className="tier-grid">{tiers.map((tier) => {
      const isFree = tier.id === "free";
      const showIntro = !annual && tier.intro != null;
      const headline = isFree ? 0 : showIntro ? tier.intro! : annual ? tier.yearly / 12 : tier.monthly;
      return <article className={`tier-card ${tier.name === "Regular" ? "recommended" : ""}`} key={tier.id}>
        <div className="tier-label"><h3>{tier.name}</h3>{tier.id === "regular" ? <span className="recommendation">Most popular</span> : null}</div><p>{tier.note}</p>
        <div className="price-line">
          <strong>{money(headline)}</strong>
          {showIntro ? <s>{money(tier.monthly)}</s> : null}
          <span>/ month</span>
        </div>
        <p className="billing-note">{isFree ? "No payment details" : showIntro ? `then ${money(tier.monthly)}/month, for new customers only` : annual ? `Billed ${money(tier.yearly)} yearly, save ${Math.round((1 - tier.yearly / (tier.monthly * 12)) * 100)}%` : "Billed monthly; cancel any time"}</p>
        <ul>{tier.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
        {isFree ? <Link className="button primary" href="/#converter">Convert for free</Link> : <p className="coming-soon">Coming soon. Nothing to buy yet.</p>}
      </article>;
    })}</div></section>
    <section className="comparison-section" id={comparison.id} aria-labelledby="compare-title"><h2 id="compare-title">{comparison.title}</h2><p>{comparison.body}</p>{table && <div className="table-scroll"><table className="compare-table"><caption className="sr-only">{table.caption}</caption><thead><tr>{table.columns.map(col => <th key={col} scope="col">{col}</th>)}</tr></thead><tbody>{table.rows.map(row => <tr key={row.recordKey}><th scope="row">{row.cells[0]}</th>{row.cells.slice(1).map((cell,i) => <td key={i}>{cell}</td>)}</tr>)}</tbody></table></div>}</section>
    <section className="faq-section" id={questions.id} aria-labelledby="pricing-faq"><h2 id="pricing-faq">{questions.title}</h2><p>{renderCopy(questions.body, questions.id)}</p>{content.faq?.map(item => <details key={item.question}><summary>{item.question}</summary><p>{renderCopy(item.answer,item.question)}</p></details>)}<Link href="/terms/#billing">Refunds and cancellation</Link></section>
  </div></main><SiteFooter config={config} /></>;
}
