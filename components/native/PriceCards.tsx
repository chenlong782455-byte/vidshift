"use client";
import { useState } from "react";
import Link from "next/link";
import { PLANS, PLAN_ORDER, money, formatBytes } from "../../lib/plans";

export function PriceCards() {
 const [yearly, setYearly] = useState(false);
 return <>
 <div className="period-picker" role="group" aria-label="Billing period">
 {[false,true].map(annual => <button key={String(annual)} type="button" aria-pressed={yearly === annual} onClick={() => setYearly(annual)}>{annual ? "Yearly" : "Monthly"}</button>)}
 </div>
        <div className="pricing-grid" data-shipsite-price-view={yearly ? "yearly" : "monthly"}>
          {PLAN_ORDER.map((id) => {
            const plan = PLANS[id];
            const paid = plan.monthly > 0;
            return (
              <article key={id} className={`tier-card${id === "regular" ? " featured" : ""}`} data-shipsite-plan={id}>
                <h2>{plan.name}</h2>
                <p className="price-amount">{money(yearly ? Math.round(plan.annual / 12) : plan.monthly)}</p>
                <p className="price-period">/month</p>
                {plan.annual ? <p className="price-yearly">{yearly ? `${money(plan.annual)} billed yearly` : "Billed monthly"}</p> : <p className="price-yearly">No yearly charge</p>}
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
 </>;
}
