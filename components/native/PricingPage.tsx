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

const LEADS: Record<string, string> = {
  free: "One video at a time, in your browser. No account, no card.",
  plus: "No waiting on your own device. Start the next video without watching this one finish.",
  pro: "No waiting, even on a long file. The cleaner, heavier result is ready when you are.",
  "week-pass": "Skip the wait for 7 days, then it ends. Nothing renews.",
  "plus-annual": "Same Plus allowance, billed once a year. Unused conversions do not roll into the next month.",
  "pro-annual": "Same Pro allowance for the long file, billed once a year. A cancelled year does not restart the monthly queue.",
};

const REFUND =
  "Cancel before the next renewal. Full refund within 14 days if that charge's allowance was unused.";

const CARD_ORDER: PlanId[] = ["free", "plus", "pro", "week-pass"];

function priceLine(id: PlanId, period: "month" | "year") {
  if (id === "free") return { amount: "$0", note: "forever", billed: null as string | null };
  if (id === "week-pass") return { amount: money(PLANS["week-pass"].priceCents), note: "once", billed: "One payment. It does not renew." };
  const monthly = PLANS[id];
  const annualId = ANNUAL_OF[id];
  if (period === "year" && annualId) {
    const annual = PLANS[annualId];
    const perMonth = Math.round(annual.priceCents / 12);
    const saved = monthly.priceCents * 12 - annual.priceCents;
    const share = monthly.priceCents > 0 ? Math.round((saved / (monthly.priceCents * 12)) * 100) : 0;
    return {
      amount: money(perMonth),
      note: share > 0 ? `/mo (save ${share}%)` : "/mo",
      billed: `Billed ${money(annual.priceCents)} a year.`,
    };
  }
  return { amount: money(monthly.priceCents), note: "/mo", billed: "Billed monthly. Cancel before the next renewal." };
}

export default function PricingPage({ content }: NativeRouteProps) {
  const [period, setPeriod] = useState<"month" | "year">("year");
  useEffect(() => { track("price_view", { page: "/pricing/" }); }, []);

  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <div className="page">
          <h1 className="tool-title">{content.h1}</h1>
          <CopyProse text={content.heroText} className="lede" />
          <p className="page-updated">
            Last updated <time dateTime="2026-12-13">13 December 2026</time>
          </p>
          <section className="proof-wrap sample-offer" aria-labelledby="site-sample-heading">
            <h2 id="site-sample-heading">Site sample, not a customer result</h2>
            <p>
              The named sample is the Big Buck Bunny trailer by Blender Foundation, CC-BY 3.0.
            </p>
            <p>
              Free converts one file up to 500 MB in this browser, with a wait, and returns a playable MP4 with no watermark and no account. A one-time pass skips that wait and does not renew.
            </p>
            <a
              className="tier-cta"
              href="/api/pay/checkout?plan=week-pass"
              data-shipsite-cta
              data-shipsite-paywall
              data-moment="result"
              data-offer="week-pass"
            >
              Get 7-Day Pass
            </a>
          </section>

          <nav className="exported-checkouts" aria-label="Paid plan checkout" hidden inert>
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
                  const hidden = cardPeriod !== period;
                  return (
                    <article
                      key={shown}
                      className="tier-card"
                      data-plan={shown}
                      data-shipsite-plan={shown}
                      data-billing={cardPeriod}
                      hidden={hidden}
                      role="listitem"
                    >
                      <h2>{p.name}</h2>
                      <p className="price-line">
                        <strong>{line.amount}</strong>
                        <span className="price-term">{line.note}</span>
                      </p>
                      {line.billed && !hidden ? (
                        <p className="price-billed">
                          {shown === "pro-annual"
                            ? `The yearly total sits beside this price: ${line.billed}`
                            : line.billed}
                        </p>
                      ) : null}
                      <p className="tier-blurb">{LEADS[shown]}</p>
                      <p className="tier-fineprint">
                        Up to {formatBytes(p.maxFileBytes)} per file
                        {p.conversionsPerMonth === null
                          ? ". No monthly cap."
                          : `. ${p.conversionsPerMonth} conversions.`}
                        {shown === "plus" ? ` A batch of ${p.batchFiles} files in one queue.` : ""}
                      </p>
                      <p className="refund-line" data-refund-terms={shown}>
                        {paid ? REFUND : "Free stays free. No card, no account, nothing to cancel or refund."}
                      </p>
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
            <p className="billing-manage">
              <a href="/api/pay/portal" data-shipsite-billing-portal>
                Manage or cancel a plan
              </a>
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
                        <td>$5.49 / month, or $46.08 / year</td>
                        <td>$9.99 / month, or $79.99 / year</td>
                        <td>One payment, then it ends</td>
                      </tr>
                      <tr>
                        <th scope="row">Conversions a month</th>
                        <td>5</td>
                        <td>30</td>
                        <td>100</td>
                        <td>10 during the pass</td>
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
