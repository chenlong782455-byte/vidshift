"use client";

import { useState } from "react";
import Link from "next/link";
import type { SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { renderCopy } from "../../lib/render-copy";

import { PLANS, PLAN_ORDER, money } from "../../lib/plans";

const tierNotes = {
  free: "Convert one clip for a handoff.",
  regular: "Queue a handful of clips together.",
  studio: "Work through a whole folder in one batch.",
};

export function PricingPage({ config, content }: { config: SiteConfig; content: PageContent }) {
  const [annual, setAnnual] = useState(false);
  const [plans, comparison, questions] = content.sections;
  const table = comparison.table;
  return <><SiteHeader config={config} /><main id="main" tabIndex={-1} className="pricing-main"><div className="wrap">
    <header className="page-heading pricing-heading"><h1 id="pricing-title">{renderCopy(content.h1, "pricing-h1")}</h1><p className="lede">{renderCopy(content.heroText || "", "pricing-hero")} <time dateTime="2026-12-01">Updated 1 December 2026.</time></p>
    </header>
    <section id={plans.id} aria-labelledby="plans-title"><h2 id="plans-title">{plans.title}</h2><p>{plans.body}</p>
      <div className="billing-toggle" role="group" aria-label="Billing period"><button type="button" aria-pressed={!annual} onClick={() => setAnnual(false)}>Monthly</button><button type="button" aria-pressed={annual} onClick={() => setAnnual(true)}>Annual</button></div>
    <div className="tier-grid">{PLAN_ORDER.map((id) => {
      const tier = PLANS[id];
      const isFree = tier.id === "free";
      const introductory = !annual && tier.id === "regular";
      const headline = annual ? tier.annual : introductory ? tier.firstMonth : tier.monthly;
      const monthlyTerms = tier.id === "regular"
        ? `New customers: ${money(tier.firstMonth)} for the first month, then ${money(tier.monthly)}/month.`
        : `${money(tier.monthly)}/month`;
      return <article className={`tier-card ${tier.name === "Regular" ? "recommended" : ""}`} key={tier.id}>
        <div className="tier-label"><h3>{tier.name}</h3>{tier.id === "regular" ? <span className="recommendation">Most popular</span> : null}</div><p>{tierNotes[id]}</p>
        <div className="price-line">
          <strong>{money(headline)}</strong>
          {!isFree && <span>{annual ? "/year" : introductory ? "first month" : "/month"}</span>}
        </div>
        <p className="billing-note">{isFree ? "No payment details" : annual ? `Billed yearly. Monthly option: ${monthlyTerms}` : `${introductory ? `For new customers, then ${money(tier.monthly)}/month. ` : ""}Or ${money(tier.annual)}/year (billed yearly).`}</p>
        <ul className="tier-limits"><li>{isFree ? "1 file at a time" : `Up to ${tier.files} files per batch`}</li><li>{isFree ? "200 MB" : `${tier.size / 1e9} GB`} per file</li></ul>
        {isFree ? <Link className="button primary" href="/#converter">Convert for free</Link> : <p className="coming-soon">Not yet available</p>}
      </article>;
    })}</div></section>
    <section className="comparison-section" id={comparison.id} aria-labelledby="compare-title"><h2 id="compare-title">{comparison.title}</h2><p>{comparison.body}</p>{table && <div className="table-scroll"><table className="compare-table"><caption className="sr-only">{table.caption}</caption><thead><tr>{table.columns.map(col => <th key={col} scope="col">{col}</th>)}</tr></thead><tbody>{table.rows.map(row => <tr key={row.recordKey}><th scope="row">{row.cells[0]}</th>{row.cells.slice(1).map((cell,i) => <td key={i}>{cell}</td>)}</tr>)}</tbody></table></div>}</section>
    <section className="faq-section" id={questions.id} aria-labelledby="pricing-faq"><h2 id="pricing-faq">{questions.title}</h2><p>{renderCopy(questions.body, questions.id)}</p>{content.faq?.map(item => <details key={item.question}><summary>{item.question}</summary><p>{renderCopy(item.answer,item.question)}</p></details>)}<Link href="/terms/#billing">Refunds and cancellation</Link></section>
  </div></main><SiteFooter config={config} /></>;
}
