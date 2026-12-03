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
        if (plan.intro > 0) return `${money(plan.intro)} first month, then ${money(plan.monthly)}/month`;
        return `${money(plan.monthly)}/month`;
      }),
    },
    {
      label: "Yearly",
      values: PLAN_ORDER.map((id) => (PLANS[id].annual ? `${money(PLANS[id].annual)}/year` : "—")),
    },
    { label: "Files per batch", values: PLAN_ORDER.map((id) => String(PLANS[id].files)) },
    { label: "Largest file", values: PLAN_ORDER.map((id) => formatBytes(PLANS[id].size)) },
    { label: "Open now", values: ["Yes", "No", "No"] },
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
        <div className="pricing-grid" data-shipsite-price-view="monthly">
          {PLAN_ORDER.map((id) => {
            const plan = PLANS[id];
            const paid = plan.monthly > 0;
            return (
              <article key={id} className={`tier-card${id === "regular" ? " featured" : ""}`} data-shipsite-plan={id}>
                <h2>{plan.name}</h2>
                <p className="price-amount">{money(plan.intro || plan.monthly)}</p>
                <p className="price-period">
                  {plan.intro
                    ? `first month, then ${money(plan.monthly)}/month`
                    : "/month"}
                </p>
                {plan.annual ? <p className="price-yearly">or {money(plan.annual)}/year, billed yearly</p> : <p className="price-yearly">No yearly charge</p>}
                <p className="price-status">{paid ? "Not open yet" : "Available now"}</p>
                <ul className="tier-benefits">
                  <li>{plan.files} {plan.files === 1 ? "file" : "files"} per batch</li>
                  <li>Up to {formatBytes(plan.size)} per file</li>
                  <li>MP4 on this device</li>
                </ul>
                {paid ? (
                  <button type="button" className="secondary-button" disabled>Coming soon</button>
                ) : (
                  <Link className="primary-button" href="/#converter">Use the free tool</Link>
                )}
              </article>
            );
          })}
        </div>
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
            <div className="compare-cards">
              {PLAN_ORDER.map((id, index) => (
                <article className="compare-card" key={id}>
                  <h3>{PLANS[id].name}</h3>
                  {rows.map((row) => (
                    <p key={row.label}><span>{row.label}</span><strong>{row.values[index]}</strong></p>
                  ))}
                </article>
              ))}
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
