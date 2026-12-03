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
  const billing = content.sections.find((section) => section.id === "billing");
  const limits = content.sections.find((section) => section.id === "limits");
  const rows = [
    { label: "Monthly price", values: PLAN_ORDER.map((id) => `${money(PLANS[id].monthly)} / month`) },
    { label: "Files per batch", values: PLAN_ORDER.map((id) => String(PLANS[id].files)) },
    { label: "Largest file", values: PLAN_ORDER.map((id) => formatBytes(PLANS[id].size)) },
    { label: "Available now", values: ["Yes", "No", "No"] },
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
                <p className="price-amount">{money(plan.monthly)}</p>
                <p className="price-period">per month</p>
                <p className="price-status">{paid ? "Not open yet" : "Available now"}</p>
                <ul className="tier-benefits">
                  <li>{plan.files} {plan.files === 1 ? "file" : "files"} per batch</li>
                  <li>Up to {formatBytes(plan.size)} per file</li>
                  <li>H.264 video and AAC audio</li>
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
            {compare.body ? <p>{renderCopy(compare.body, "compare")}</p> : null}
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

        {billing ? (
          <section className="copy-block" id="billing">
            <h2>{billing.title}</h2>
            {billing.body ? <p>{renderCopy(billing.body, "billing")}</p> : null}
          </section>
        ) : null}

        {limits ? (
          <section className="copy-block" id="limits">
            <h2>{limits.title}</h2>
            {limits.body ? <p>{renderCopy(limits.body, "limits")}</p> : null}
            {limits.items?.length ? (
              <ul className="section-list">
                {limits.items.map((item) => (
                  <li key={item.title}>
                    <strong>{item.title}</strong>
                    <span>{renderCopy(item.body, `limits-${item.title}`)}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}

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
