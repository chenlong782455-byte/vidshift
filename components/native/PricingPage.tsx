"use client";

import { useState } from "react";
import Link from "next/link";
import type { SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { renderCopy } from "../../lib/render-copy";

import { PLANS, PLAN_ORDER, money, quote } from "../../lib/plans";

const tierNotes = {
  free: "Convert one video to MP4.",
  regular: "Convert a short queue to MP4.",
  studio: "Convert a whole folder to MP4.",
};

export function PricingPage({ config, content }: { config: SiteConfig; content: PageContent }) {
  const [annual, setAnnual] = useState(false);
  const [plans, comparison, questions] = content.sections;
  const table = comparison.table;
  return <><SiteHeader config={config} /><main id="main" tabIndex={-1} className="pricing-main"><div className="wrap"><p className="updated"><time dateTime="2026-12-01">Updated 1 December 2026</time></p>
    <header className="page-heading pricing-heading"><h1 id="pricing-title">{renderCopy(content.h1, "pricing-h1")}</h1><p className="lede">{renderCopy(content.heroText || "", "pricing-hero")}</p>
    </header>
    <section id={plans.id} aria-labelledby="plans-title"><h2 id="plans-title">{plans.title}</h2>
      <div className="billing-toggle" role="group" aria-label="Billing period"><button type="button" aria-pressed={!annual} onClick={() => setAnnual(false)}>Monthly</button><button type="button" aria-pressed={annual} onClick={() => setAnnual(true)}>Annual</button></div>
    <div className="tier-grid">{PLAN_ORDER.map((id) => {
      const tier = PLANS[id];
      const isFree = tier.id === "free";
      const offer = quote(id, annual ? "annual" : "monthly", true);
      const period = annual ? "year" : "month";
      const headline = isFree ? money(0) : annual ? money(tier.annual / 12) : money(offer.first);
      return <article className={`tier-card ${tier.id === "regular" ? "recommended" : ""}`} key={tier.id}>
        <div className="tier-label"><h3>{tier.name}</h3>{tier.id === "regular" ? <span className="recommendation">Most popular</span> : null}</div>
        <p className="tier-note">{tierNotes[id]}</p>
        <div className="price-line">
          <strong>{headline}</strong>
          {!isFree && <span>/month</span>}
          {offer.intro && <s className="was-price">{money(offer.renewal)}</s>}
        </div>
        <p className="billing-note">{isFree ? "Open now. No payment details." : offer.intro ? `First month ${money(offer.first)}, then ${money(offer.renewal)} a month. New customers only.` : annual ? `Billed ${money(tier.annual)} a year. Save two months.` : `Billed ${money(tier.monthly)} each month.`}</p>
        <ul className="tier-limits"><li>{isFree ? "1 video" : `${tier.files} videos in one batch`}</li><li>{isFree ? "Up to 200 MB" : `Up to ${tier.size / 1e9} GB each`}</li><li>MP4 with H.264 and AAC</li></ul>
        {isFree ? <Link className="button primary" href="/#converter">Convert for free</Link> : <p className="coming-soon">Not yet available</p>}
      </article>;
    })}</div>
    <p className="plan-status">{plans.body}</p>
    </section>
    <section className="comparison-section" id={comparison.id} aria-labelledby="compare-title"><h2 id="compare-title">{comparison.title}</h2><p>{comparison.body}</p>{table && <div className="table-scroll"><table className="compare-table"><caption className="sr-only">{table.caption}</caption><thead><tr>{table.columns.map(col => <th key={col} scope="col">{col}</th>)}</tr></thead><tbody>{table.rows.map(row => <tr key={row.recordKey}><th scope="row">{row.cells[0]}</th>{row.cells.slice(1).map((cell,i) => <td key={i}>{cell}</td>)}</tr>)}</tbody></table></div>}</section>
    <section className="faq-section" id={questions.id} aria-labelledby="pricing-faq"><h2 id="pricing-faq">{questions.title}</h2><p>{renderCopy(questions.body, questions.id)}</p>{content.faq?.map(item => <details key={item.question}><summary>{item.question}</summary><p>{renderCopy(item.answer,item.question)}</p></details>)}<Link href="/terms/#billing">Refunds and cancellation</Link></section>
  </div></main><SiteFooter config={config} /></>;
}
