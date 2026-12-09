"use client";

import { useEffect, useState } from "react";
import { siteConfig } from "@/lib/site-config";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { CopyProse } from "@/components/CopyProse";
import type { NativeRouteProps } from "@/components/native/registry";
import { PLANS, PLAN_ORDER, money, monthlyEquivalent, formatBytes } from "@/lib/plans";
import { track } from "@/lib/events";

type Billing = "monthly" | "yearly";

const BLURBS: Record<string, string> = {
  free: "One video at a time, in your browser. No account, no card.",
  regular: "A batch queue for a folder of clips, with files ten times larger.",
  studio: "The whole camera roll in one sitting — the biggest files, the longest lists.",
};

export default function PricingPage({ content }: NativeRouteProps) {
  const free = PLANS.free;
  const [billing, setBilling] = useState<Billing>("monthly");
  // The funnel's price_view: the pricing page has rendered its tier prices.
  useEffect(() => { track("price_view", { page: "/pricing/" }); }, []);
  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <section className="page-hero">
          <div className="container">
            <h1>{content.h1}</h1>
            <CopyProse text={content.heroText} className="lede" />
          </div>
        </section>

        <div className="container prose-stack">
          <section className="tier-grid-wrap">
            <div className="billing-toggle" role="group" aria-label="Billing period">
              <button
                type="button"
                className={billing === "monthly" ? "billing-btn is-on" : "billing-btn"}
                aria-pressed={billing === "monthly"}
                onClick={() => setBilling("monthly")}
              >
                Monthly
              </button>
              <button
                type="button"
                className={billing === "yearly" ? "billing-btn is-on" : "billing-btn"}
                aria-pressed={billing === "yearly"}
                onClick={() => setBilling("yearly")}
              >
                Yearly — two months free
              </button>
            </div>
            <div className="tier-grid">
              {PLAN_ORDER.map((id) => {
                const p = PLANS[id];
                const paid = p.monthly > 0;
                const perMonth = billing === "yearly" ? monthlyEquivalent(p.yearly) : money(p.monthly);
                return (
                  <article key={id} className={`tier-card${id === "regular" ? " is-recommended" : ""}`} data-plan={id}>
                    <h2>{p.name}</h2>
                    {id === "regular" ? <span className="tier-flag">Most picked</span> : null}
                    <p className="price-line">
                      <strong>{paid ? perMonth : "$0"}</strong>
                      <span className="price-term">
                        {paid
                          ? billing === "yearly"
                            ? `/month, billed yearly (${money(p.yearly)}/year)`
                            : "/month, billed monthly"
                          : "/mo — free forever"}
                      </span>
                    </p>
                    {paid ? (
                      <p className="price-alt">
                        {billing === "yearly"
                          ? `Or ${money(p.monthly)}/month, billed monthly`
                          : `Or ${money(p.yearly)}/year — ${monthlyEquivalent(p.yearly)}/mo billed yearly`}
                      </p>
                    ) : null}
                    <p className="tier-blurb">{BLURBS[id]}</p>
                    <ul className="tier-list">
                      <li>
                        <strong>{p.files}</strong> video{p.files === 1 ? "" : "s"} per queue
                      </li>
                      <li>
                        Up to <strong>{formatBytes(p.size)}</strong> per file
                      </li>
                      <li>H.264 + AAC MP4, playable preview</li>
                      {paid ? <li>Batch queue runs without sign-in prompts</li> : <li>No account needed</li>}
                    </ul>
                    {paid ? (
                      <>
                        <span className="tier-cta tier-soon" aria-disabled="true">
                          Coming soon
                        </span>
                        <p className="tier-soon-note">Paid plans open once account sign-in is live.</p>
                      </>
                    ) : (
                      <a className="tier-cta is-secondary" href="/#converter">
                        Use the free converter
                      </a>
                    )}
                  </article>
                );
              })}
            </div>
            <p className="price-smallprint">
              Every plan converts the same way — in your browser, your files never uploaded. Paid plans are about how much you convert at once. Cancel anytime from the billing portal.
            </p>
          </section>

          {content.sections.map((s) => (
            <section key={s.id} id={s.id} className="copy-section">
              <h2>{s.title}</h2>
              <CopyProse text={s.body} />
              {s.id === "comparison" ? (
                <table className="compare-table">
                  <thead>
                    <tr>
                      <th scope="col">What you get</th>
                      {PLAN_ORDER.map((id) => (
                        <th scope="col" key={id}>
                          {PLANS[id].name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th scope="row">Videos per queue</th>
                      <td>1</td>
                      <td>10</td>
                      <td>30</td>
                    </tr>
                    <tr>
                      <th scope="row">Largest file</th>
                      <td>200 MB</td>
                      <td>1 GB</td>
                      <td>2 GB</td>
                    </tr>
                    <tr>
                      <th scope="row">Monthly price</th>
                      <td>$0</td>
                      <td>$9.90</td>
                      <td>$19.99</td>
                    </tr>
                    <tr>
                      <th scope="row">Yearly price</th>
                      <td>$0</td>
                      <td>
                        $99/year
                        <span className="table-sub">($8.25/mo billed yearly)</span>
                      </td>
                      <td>
                        $199.90/year
                        <span className="table-sub">($16.66/mo billed yearly)</span>
                      </td>
                    </tr>
                    <tr>
                      <th scope="row">Billing</th>
                      <td>—</td>
                      <td>Monthly or yearly, cancel anytime</td>
                      <td>Monthly or yearly, cancel anytime</td>
                    </tr>
                  </tbody>
                </table>
              ) : null}
              {s.items ? (
                <ul className="point-list">
                  {s.items.map((it, i) => (
                    <li key={i}>
                      <strong>{it.title}</strong>
                      <CopyProse text={it.body} className="point-body" />
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}

          {(content.faq ?? []).length > 0 ? (
            <section id="pricing-faq" className="copy-section">
              <h2>Pricing questions</h2>
              <dl className="faq-list">
                {(content.faq ?? []).map((q) => (
                  <div key={q.question} className="faq-item">
                    <dt>{q.question}</dt>
                    <dd>
                      <CopyProse text={q.answer} />
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}
        </div>
      </main>
      <SiteFooter config={siteConfig} />
      <span hidden data-free-files={free.files} />
    </>
  );
}
