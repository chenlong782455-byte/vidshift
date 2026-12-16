"use client";

import { useEffect, useState } from "react";
import { siteConfig } from "@/lib/site-config";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { CopyProse } from "@/components/CopyProse";
import type { NativeRouteProps } from "@/components/native/registry";
import { PLANS, ANNUAL_OF, money, formatBytes, type PlanId } from "@/lib/plans";
import { track } from "@/lib/events";
import { ShipsitePlanAction } from "@/components/ShipsitePlanAction";

function CheckoutLink({ plan, label, className }: { plan: string; label: string; className?: string }) {
  return (
    <a
      className={className ? `tier-cta ${className}` : "tier-cta"}
      href={`/api/pay/checkout?plan=${plan}`}
      data-shipsite-checkout={plan}
      data-product={plan}
    >
      {label}
    </a>
  );
}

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
        if (Number.isInteger(count) && count >= 0) setResults(count);
      })
      .catch(() => {});
    return () => { live = false; };
  }, []);
  return { results };
}

const BLURBS: Record<string, string> = {
  free: "One video at a time, in your browser. No account, no card.",
  plus: "Thirty conversions a month, files up to 2 GB, up to 10 in a batch.",
  pro: "The heavier-week plan. File size and monthly allowance are in the plan table.",
  "week-pass": "Ten conversions and files up to 2 GB, for one busy week.",
};

const REFUND =
  "Cancel before the next renewal. Full refund within 14 days if that charge's allowance was unused.";

const CARD_ORDER: PlanId[] = ["free", "plus", "pro", "week-pass"];

function priceLine(id: PlanId, period: "month" | "year") {
  if (id === "free") return { amount: "$0", note: "forever", billed: null as string | null };
  if (id === "week-pass") return { amount: money(PLANS["week-pass"].priceCents), note: "once", billed: "Does not renew." };
  const monthly = PLANS[id];
  const annualId = ANNUAL_OF[id];
  if (period === "year" && annualId) {
    const annual = PLANS[annualId];
    const perMonth = Math.round(annual.priceCents / 12);
    const saved = monthly.priceCents * 12 - annual.priceCents;
    return {
      amount: money(perMonth),
      note: "/mo",
      billed: `Billed ${money(annual.priceCents)} a year. Compared with the regular monthly price (${money(monthly.priceCents)}), that is ${money(saved)} less over 12 months. There is no separate introductory year.`,
    };
  }
  return { amount: money(monthly.priceCents), note: "/mo", billed: "Billed monthly. Cancel before the next renewal." };
}

export default function PricingPage({ content }: NativeRouteProps) {
  const proof = useWeekResults();
  const [period, setPeriod] = useState<"month" | "year">("year");
  useEffect(() => { track("price_view", { page: "/pricing/" }); }, []);

  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <div className="page">
          <h1 className="tool-title">{content.h1}</h1>
          <CopyProse text={content.heroText} className="lede" />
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

          <nav className="exported-checkouts" aria-label="Paid plan checkout">
        {[
          { plan: "plus", label: "Get Plus" },
          { plan: "pro", label: "Get Pro" },
          { plan: "week-pass", label: "Get 7-Day Pass" },
          { plan: "plus-annual", label: "Get Plus yearly" },
    { plan: "pro-annual", label: "Get Pro yearly" },
        ].map((link) => (
          <a
            key={link.plan}
            className="tier-cta"
            href={`/api/pay/checkout?plan=${link.plan}`}
            data-shipsite-checkout={link.plan}
            data-product={link.plan}
          >
            {link.label}
          </a>
        ))}
      </nav>
          <section className="tier-grid-wrap ss-plans-wrap">
            <div className="billing-toggle" role="radiogroup" aria-label="Billing period">
              <label className={period === "month" ? "is-on" : ""}>
                <input type="radio" name="ss-billing" value="month" checked={period === "month"} onChange={() => setPeriod("month")} />
                Monthly
              </label>
              <label className={period === "year" ? "is-on" : ""}>
                <input type="radio" name="ss-billing" value="year" checked={period === "year"} onChange={() => setPeriod("year")} />
                Yearly
              </label>
            </div>
            <div className="tier-grid" role="list">
              {CARD_ORDER.map((id) => {
                const p = PLANS[id];
                const paid = p.priceCents > 0;
                const periods: Array<"month" | "year"> = id === "plus" || id === "pro" ? ["month", "year"] : ["month"];
                return periods.map((cardPeriod) => {
                  const shown = cardPeriod === "year" ? ANNUAL_OF[id]! : id;
                  const line = priceLine(id, cardPeriod);
                  const recommended = id === "pro";
                  const hidden = cardPeriod !== period;
                  return (
                    <article
                      key={shown}
                      className={`tier-card${recommended ? " is-recommended" : ""}`}
                      data-plan={shown}
                      data-shipsite-plan={shown}
                      data-billing={cardPeriod}
                      hidden={hidden}
                      role="listitem"
                    >
                      <h2>{p.name}</h2>
                      {recommended ? <span className="tier-flag">Most picked</span> : null}
                      <p className="price-line">
                        <strong>{line.amount}</strong>
                        <span className="price-term">{line.note}</span>
                      </p>
                      {line.billed ? <p className="price-billed">{line.billed}</p> : null}
                      <p className="refund-line" data-refund-terms={shown}>
                        {paid ? REFUND : "Free stays free. No card, no account, nothing to cancel or refund."}
                      </p>
                      <p className="tier-blurb">{BLURBS[id]}</p>
                      <ul className="tier-list">
                        {id === "plus" || id === "pro" || id === "week-pass" ? (
                          <li>Queue size, file size and monthly count are in the plan table.</li>
                        ) : (
                          <>
                            <li>
                              <strong>{p.batchFiles}</strong> video{p.batchFiles === 1 ? "" : "s"} per queue
                            </li>
                            <li>
                              Up to <strong>{formatBytes(p.maxFileBytes)}</strong> per file
                            </li>
                            <li>
                              {p.conversionsPerMonth === null
                                ? "No monthly cap"
                                : <><strong>{p.conversionsPerMonth}</strong> conversions a month</>}
                            </li>
                          </>
                        )}
                      </ul>
                      {paid ? (
                        <ShipsitePlanAction>
                          <CheckoutLink
                            plan={shown}
                            label={id === "week-pass" ? "Get 7-Day Pass" : `Get ${p.name}`}
                          />
                        </ShipsitePlanAction>
                      ) : (
                        <a className="tier-cta is-secondary" href="/#converter">
                          Use the free converter
                        </a>
                      )}
                    </article>
                  );
                });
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
                <div className="ss-scroll">
                  <table className="compare-table">
                    <caption>What each plan allows</caption>
                    <thead>
                      <tr>
                        <th scope="col">What you get</th>
                        <th scope="col">Free</th>
                        <th scope="col">Plus</th>
                        <th scope="col">Pro</th>
                        <th scope="col">7-Day Pass</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <th scope="row">Price</th>
                        <td>$0</td>
                        <td>$5.49 / month, or $46.08 / year (the yearly charge, not a cheaper introductory year; the saving is versus the regular monthly price)</td>
                        <td>$9.99 / month, or $79.99 / year (the yearly charge, not a cheaper introductory year; the saving is versus the regular monthly price)</td>
                        <td>$2.49 once</td>
                      </tr>
                      <tr>
                        <th scope="row">Conversions a month</th>
                        <td>5</td>
                        <td>30</td>
                        <td>100</td>
                        <td>10 in 7 days</td>
                      </tr>
                      <tr>
                        <th scope="row">Largest file</th>
                        <td>500 MB</td>
                        <td>2 GB</td>
                        <td>4 GB</td>
                        <td>2 GB</td>
                      </tr>
                      <tr>
                        <th scope="row">Videos per queue</th>
                        <td>1</td>
                        <td>10</td>
                        <td>10</td>
                        <td>10</td>
                      </tr>
                      <tr>
                        <th scope="row">Cancel and refund</th>
                        <td>Nothing to cancel</td>
                        <td>{REFUND}</td>
                        <td>{REFUND}</td>
                        <td>Does not renew. Full refund within 14 days if unused.</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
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
    </>
  );
}
