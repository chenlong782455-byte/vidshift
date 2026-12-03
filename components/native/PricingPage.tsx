"use client";

import Link from "next/link";
import type { SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { formatBytes, money, PLANS, type PlanId } from "../../lib/plans";

const order: PlanId[] = ["free", "regular", "studio"];

function benefits(id: PlanId): string[] {
  if (id === "free") {
    return ["1 file at a time", "Up to 200 MB", "Converts on this device", "No sign-in"];
  }
  if (id === "regular") {
    return ["10 files per batch", "Up to 1 GB each", "Stays on this device"];
  }
  return ["30 files per batch", "Up to 2 GB each", "Stays on this device"];
}

export function PricingPage({ config, content }: { config: SiteConfig; content: PageContent }) {
  const compare = content.sections.find((item) => item.id === "compare");
  const billing = content.sections.find((item) => item.id === "billing");

  const rows = [
    { label: "Monthly price", values: order.map((id) => money(PLANS[id].monthly)) },
    { label: "Files per batch", values: order.map((id) => String(PLANS[id].files)) },
    { label: "Largest file", values: order.map((id) => formatBytes(PLANS[id].size)) },
    { label: "Available now", values: ["Yes", "No", "No"] },
  ];

  return (
    <>
      <SiteHeader config={config} currentPath="/pricing/" />
      <main className="page-main pricing-page">
        <header className="page-heading">
          <h1>{content.h1}</h1>
          {content.heroText ? <p className="lede">{content.heroText}</p> : null}
        </header>

        <section className="pricing-grid" aria-label="Plans">
          {order.map((id) => {
            const plan = PLANS[id];
            const paid = id !== "free";
            return (
              <article key={id} className={id === "regular" ? "tier-card popular" : "tier-card"} data-plan={id}>
                <h2>{plan.name}</h2>
                <p className="price-amount">{money(plan.monthly)}</p>
                <p className="price-period">per month</p>
                <p className="price-status">{paid ? "Coming soon" : "Available now"}</p>
                <ul className="tier-benefits">
                  {benefits(id).map((item) => <li key={item}>{item}</li>)}
                </ul>
                {paid ? (
                  <button type="button" className="secondary-button" disabled>Coming soon</button>
                ) : (
                  <Link className="primary-button" href="/#converter">Convert for free</Link>
                )}
              </article>
            );
          })}
        </section>

        {compare ? (
          <section className="copy-block" id="compare">
            <h2>{compare.title}</h2>
            {compare.body ? <p>{compare.body}</p> : null}
            <div className="table-scroll">
              <table className="compare-table">
                <thead>
                  <tr>
                    <th scope="col"> </th>
                    {order.map((id) => <th key={id} scope="col">{PLANS[id].name}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.label}>
                      <th scope="row">{row.label}</th>
                      {row.values.map((value, index) => <td key={order[index]}>{value}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {billing ? (
          <section className="copy-block" id="billing">
            <h2>{billing.title}</h2>
            <p>{billing.body}</p>
          </section>
        ) : null}

        {content.faq?.length ? (
          <section className="copy-block faq-section" id="faq">
            <h2>Questions</h2>
            {content.faq.map((item) => (
              <details key={item.question}>
                <summary>{item.question}</summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </section>
        ) : null}

        <p className="pricing-return">
          <Link href="/#converter">Back to the free converter</Link>
        </p>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
