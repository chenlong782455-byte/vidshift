import { PriceCards } from "./PriceCards";
import Link from "next/link";
import type { SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { renderCopy } from "../../lib/render-copy";
import { uiStringsFor } from "../../lib/ui-strings";
import { formatBytes, money, PLANS, PLAN_ORDER } from "../../lib/plans";

export function PricingPage({ config, content }: { config: SiteConfig; content: PageContent }) {
  const ui = uiStringsFor(config.language);
  const compare = content.sections.find((section) => section.id === "compare");
  const notes = content.sections.filter((section) => section.id === "billing" || section.id === "limits");
  const rows = [
    {
      label: "Monthly",
      values: PLAN_ORDER.map((id) => {
        const plan = PLANS[id];
        return `${money(plan.monthly)}/month`;
      }),
    },
    {
      label: "Yearly",
      values: PLAN_ORDER.map((id) => (PLANS[id].annual ? `${money(PLANS[id].annual)}/year` : "—")),
    },
    { label: "Files per batch", values: PLAN_ORDER.map((id) => String(PLANS[id].files)) },
    { label: "Largest file", values: PLAN_ORDER.map((id) => formatBytes(PLANS[id].size)) },
    { label: "Available now", values: ["Yes", "Coming soon", "Coming soon"] },
  ];

  return (
    <>
      <SiteHeader config={config} />
      <main id="main" className="pricing-main">
        <header className="page-heading">
          <p className="eyebrow">{config.brandName}</p>
          <h1>{renderCopy(content.h1, "pricing-h1")}</h1>
          <p className="lede">{renderCopy(content.heroText, "pricing-hero")}</p>
          <p className="page-updated">Updated <time dateTime="2026-12-03">December 3, 2026</time></p>
        </header>

        <section id="plans" className="pricing-plans">
        <h2 className="section-label">Plans</h2>
          <PriceCards />
        </section>

        <p className="pricing-return">
          <Link href="/#converter">Back to the free converter</Link>
        </p>

        {compare ? (
          <section className="copy-block" id="compare">
            <h2>{compare.title}</h2>
            <div className="table-scroll" tabIndex={0} role="region" aria-label="Plan comparison">
              <table className="compare-table">
                <caption className="sr-only">{compare.title}</caption>
                <thead>
                  <tr>
                    <th scope="col"> </th>
                    {PLAN_ORDER.map((id) => <th key={id} scope="col">{PLANS[id].name}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.label}>
                      <th scope="row">{row.label}</th>
                      {row.values.map((value, index) => <td key={PLAN_ORDER[index]}>{value}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {notes.map((section) => (
          <section className="copy-block pricing-note" id={section.id} key={section.id}>
            <h2>{section.title}</h2>
            {section.body ? <p>{renderCopy(section.body, section.id)}</p> : null}
          </section>
        ))}

        <section className="faq-section" id="faq">
          <h2>{ui.faq}</h2>
          <div className="faq-list">
            {(content.faq ?? []).map((item) => (
              <details key={item.question}>
                <summary>{item.question}</summary>
                <p>{renderCopy(item.answer, "faq")}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
