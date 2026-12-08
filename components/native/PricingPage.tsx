import { siteConfig } from "@/lib/site-config";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { uiStringsFor } from "../../lib/ui-strings";
import { PLANS, money } from "./plans";
import { CopySectionBody, PageFaq, renderCopy, type CopySection } from "./copy-blocks";
import content from "../../content/pricing.json";

const TIERS = [
  { plan: PLANS.free, tag: "free" },
  { plan: PLANS.regular, tag: "regular" },
  { plan: PLANS.studio, tag: "studio" },
] as const;

function TierCard({ plan, period }: { plan: (typeof PLANS)["free" | "regular" | "studio"]; period: "monthly" | "annual" }) {
  const price = period === "annual" ? plan.annual : plan.monthly;
  const isFree = plan.id === "free";
  const intro = plan.id === "regular" && period === "monthly";
  const files = plan.files === 1 ? "1 video at a time" : `${plan.files} videos at a time`;
  const size = plan.size >= 1_000_000_000 ? `${plan.size / 1_000_000_000} GB per video` : "200 MB per video";
  return (
    <div className={`tier-card${plan.id === "regular" ? " tier-featured" : ""}`}>
      {plan.id === "regular" ? <p className="tier-flag">Most popular</p> : null}
      <h3 className="tier-name">{plan.name}</h3>
      {period === "monthly" ? (
        isFree ? (
          <p className="tier-price">$0</p>
        ) : (
          <>
            <p className="tier-price">
              {money(price)}
              <span className="tier-per"> / month</span>
            </p>
            {intro ? <p className="tier-intro">First month $1, then $9 a month.</p> : null}
          </>
        )
      ) : (
        <>
          <p className="tier-price">
            {money(price)}
            <span className="tier-per"> / year</span>
          </p>
          <p className="tier-intro">billed {money(price)} yearly</p>
        </>
      )}
      <ul className="tier-list">
        <li>{files}</li>
        <li>{size}</li>
        <li>MP4 with H.264 video and AAC audio</li>
        <li>{isFree ? "Converted on this device, no account" : "Converted on this device, account for the batch"}</li>
      </ul>
      {isFree ? (
        <a className="button button-secondary tier-cta" href="/#converter">
          Convert for free
        </a>
      ) : (
        <button className="button button-primary tier-cta" type="button" disabled aria-disabled="true">
          Paid plans coming soon
        </button>
      )}
    </div>
  );
}

export default function PricingPage() {
  const strings = uiStringsFor("en");
  const sections = (content.sections || []) as CopySection[];
  const faq = content.faq || [];
  return (
    <div className="page">
      <a className="skip-link" href="#main">
        {strings.skip}
      </a>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <div className="stage page-hero">
          <div className="stage-inner">
            <div className="hero-col">
              <h1 id="hero-title" className="hero-title">
                {content.h1}
              </h1>
              <p className="hero-lede">{renderCopy(content.heroText)}</p>
            </div>
          </div>
        </div>
        {sections.map((section) =>
          section.id === "plans" ? (
            <section className="page-section" id="plans" key={section.id}>
              <div className="section-inner">
                <h2>{section.title}</h2>
                {section.body ? (
                  <div className="section-body-prose">
                    {section.body.split(/\n\n+/).map((para, i) => (
                      <p key={i}>{renderCopy(para)}</p>
                    ))}
                  </div>
                ) : null}
                <fieldset className="billing-toggle">
                  <legend className="visually-hidden">Billing period</legend>
                  <label className="billing-option">
                    <input type="radio" name="billing" value="monthly" id="billing-monthly" defaultChecked />
                    <span>Monthly</span>
                  </label>
                  <label className="billing-option">
                    <input type="radio" name="billing" value="annual" id="billing-annual" />
                    <span>Yearly</span>
                  </label>
                </fieldset>
                <div className="tier-grid" data-period="monthly">
                  {TIERS.map(({ plan }) => (
                    <TierCard key={plan.id} plan={plan} period="monthly" />
                  ))}
                </div>
                <div className="tier-grid" data-period="annual">
                  {TIERS.map(({ plan }) => (
                    <TierCard key={plan.id} plan={plan} period="annual" />
                  ))}
                </div>
                <p className="plans-smallprint">
                  Both paid plans convert on your own device like Free does; the plan confirms the larger batch on the
                  server before it starts. Cancel any time.
                </p>
              </div>
            </section>
          ) : (
            <section className="page-section" id={section.id} key={section.id}>
              <div className="section-inner">
                <h2>{section.title}</h2>
                <CopySectionBody section={section} />
              </div>
            </section>
          ),
        )}
        <PageFaq faq={faq} title="Pricing questions" />
      </main>
      <SiteFooter />
    </div>
  );
}
