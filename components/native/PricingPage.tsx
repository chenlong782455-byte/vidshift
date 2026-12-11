"use client";

import { useEffect, useState } from "react";
import { siteConfig } from "@/lib/site-config";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { CopyProse } from "@/components/CopyProse";
import type { NativeRouteProps } from "@/components/native/registry";
import { PLANS, PLAN_ORDER, money, formatBytes } from "@/lib/plans";
import { track } from "@/lib/events";

type Proof = { results: number | null };

function useWeekResults(): Proof {
  const [results, setResults] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    fetch("/api/conversion-proof", { headers: { accept: "application/json" } })
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (!live || !body) return;
        const block = body.blocks?.results;
        const count = Number.isInteger(block?.count) ? block.count : body.results;
        // Only a count the endpoint itself computed. Never invent a zero when the route fails.
        if (Number.isInteger(count) && count >= 0) setResults(count);
      })
      .catch(() => {});
    return () => { live = false; };
  }, []);
  return { results };
}

const BLURBS: Record<string, string> = {
  free: "One video at a time, in your browser. No account, no card.",
  regular: "A batch queue for a folder of clips, with files ten times larger.",
  studio: "The whole camera roll in one sitting — the biggest files, the longest lists.",
};

export default function PricingPage({ content }: NativeRouteProps) {
  const free = PLANS.free;
  const proof = useWeekResults();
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
          <section className="proof-wrap" aria-labelledby="week-results-heading" data-week-results={proof.results === null ? "pending" : String(proof.results)}>
            <h2 id="week-results-heading">This week on Vidshift</h2>
            {proof.results === null ? (
              <p className="proof-pending">Checking the last 7 days…</p>
            ) : (
              <p className="proof-count">
                <strong>{proof.results}</strong>
                <span> {proof.results === 1 ? "file" : "files"} converted in the last 7 days. This is the count stored by the converter, not an estimate.</span>
              </p>
            )}
            <p className="proof-note">No reviews are shown until someone who converted opts in to share one. Nothing here is invented.</p>
          </section>

          <section className="tier-grid-wrap">
            <div className="tier-grid">
              {PLAN_ORDER.map((id) => {
                const p = PLANS[id];
                const paid = p.monthly > 0;
                return (
                  <article key={id} className={`tier-card${id === "regular" ? " is-recommended" : ""}`} data-plan={id}>
                    <h2>{p.name}</h2>
                    {id === "regular" ? <span className="tier-flag">Most picked</span> : null}
                    <p className="price-line">
                      {paid ? (
                        <>
                          <strong>Get Regular — $9.90/month</strong>
                          <span className="price-term">
                            {id === "regular" ? "the entry plan, billed monthly" : "entry plan. This card is Studio — $19.99/month"}
                          </span>
                        </>
                      ) : (
                        <>
                          <strong>$0</strong>
                          <span className="price-term">/mo — free forever</span>
                        </>
                      )}
                    </p>
                    <p className="refund-line" data-refund-terms={id}>
                      {paid
                        ? "Not on sale yet. Cancel and refund terms are in the note under these cards and on the terms page."
                        : "Free stays free. No card, no account, nothing to cancel or refund."}
                    </p>
                    <p className="tier-blurb">{BLURBS[id]}</p>
                    <ul className="tier-list">
                      <li>
                        <strong>{p.files}</strong> video{p.files === 1 ? "" : "s"} per queue
                      </li>
                      <li>
                        Up to <strong>{formatBytes(p.size)}</strong> per file
                      </li>
                      {paid ? <li>Batch queue runs without sign-in prompts</li> : <li>No account needed</li>}
                    </ul>
                    {paid ? (
                      <>
                        <span className="tier-cta tier-soon" data-shipsite-cta="" data-shipsite-offer="regular-monthly" data-product="regular" aria-disabled="true">
                          Get Regular — $9.90/month
                        </span>
                        <p className="tier-soon-note">
                          {id === "studio" ? "Studio is $19.99/month. " : ""}
                          Coming soon — paid plans open once account sign-in is live. No checkout yet.
                        </p>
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
              Every plan converts the same way — in your browser, your files never uploaded. Paid plans are about how much you convert at once. Cancel and refund terms sit beside each price and on the terms page.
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
                      <th scope="row">Price</th>
                      <td>$0</td>
                      <td>$9.90/month</td>
                      <td>$19.99/month</td>
                    </tr>
                    <tr>
                      <th scope="row">Cancel and refund</th>
                      <td>Nothing to cancel</td>
                      <td>Cancel before the next renewal. Full refund within 14 days if that charge's allowance was unused.</td>
                      <td>Cancel before the next renewal. Full refund within 14 days if that charge's allowance was unused.</td>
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
