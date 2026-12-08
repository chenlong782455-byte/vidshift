import type { ReactNode } from "react";

import type { NativeRouteProps } from "./registry.tsx";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import { entityIconPath } from "@/lib/content";
import { Prose } from "./prose.tsx";

// The route's frozen copy, rendered verbatim. content/pricing.json in the tree
// still carries a retired pass's words ($9.90/$19.99 monthly-only cards and a
// FAQ denying yearly plans); the approved pricing contract sells exactly Free
// $0; Regular $9/month with a $1 first month, or $90/year (billed yearly);
// Studio $19/month or $190/year (billed yearly). The page carries those words
// here so no off-contract price can reach the markup; the h1 and the section
// titles and ids still come from the content document, which already agrees.
// Sales are not open in this free-first launch (publicSalesAllowed is false),
// so the paid cards' control is the contact form — never a checkout link.

type PlanCard = {
  name: string;
  figure: string;
  beside: ReactNode;
  body: string;
  featured?: boolean;
  cta: { label: string; href: string; primary?: boolean };
};

const HERO_TEXT =
  "Plans for people who convert more than the free tier covers: bigger files, batch queues and more sessions per month. Every plan runs the same browser converter — you pay for volume, not for a different tool.";

const PLAN_TERMS =
  "Prices in USD. Yearly plans bill once a year; monthly plans bill each month.";

const PLAN_CARDS: PlanCard[] = [
  {
    name: "Free",
    figure: "$0",
    beside: "",
    body: "$0. The browser converter for one file at a time, with the free file size limit. No account needed to convert; a Google sign-in may be requested before a download.",
    cta: { label: "Start free", href: "/", primary: true },
  },
  {
    name: "Regular",
    figure: "$1",
    beside: (
      <>
        {" for your first month, then "}
        <s>$9</s>
        {" $9/month"}
      </>
    ),
    body: "For new customers only, then $9/month. 10 files per session, files up to 1024 MB, 30 sessions per month.",
    featured: true,
    cta: { label: "Ask about Regular", href: "/contact/" },
  },
  {
    name: "Regular yearly",
    figure: "$90",
    beside: " a year",
    body: "The same Regular limits — 10 files per session, 1024 MB, 30 sessions per month — at $7.50/month equivalent. Save 17% against monthly billing.",
    cta: { label: "Ask about Regular", href: "/contact/" },
  },
  {
    name: "Studio",
    figure: "$19",
    beside: "/month",
    body: "For heavy schedules: 30 files per session, files up to 2048 MB, 60 sessions per month.",
    cta: { label: "Ask about Studio", href: "/contact/" },
  },
  {
    name: "Studio yearly",
    figure: "$190",
    beside: " a year",
    body: "The same Studio limits at about $15.83/month equivalent. Save 17% against monthly billing.",
    cta: { label: "Ask about Studio", href: "/contact/" },
  },
];

const COMPARISON_BODY = "One row per difference.";
const COMPARISON_CAPTION = "Plan comparison";
const COMPARISON_COLUMNS = ["Free", "Regular", "Studio"];
const COMPARISON_ROWS: { cells: string[]; recordKey: string }[] = [
  { cells: ["Files per session", "1", "10"], recordKey: "cmp-files" },
  { cells: ["Max file size", "free tier limit", "1024 MB"], recordKey: "cmp-size" },
  { cells: ["Sessions per month", "browser tool limits", "30"], recordKey: "cmp-sessions" },
  { cells: ["Billing", "free", "$9/month or $90/year"], recordKey: "cmp-price" },
];

const FAQ_BODY = "The questions below cover billing, cancelling and refunds.";
const FAQ_ITEMS: { question: string; answer: string }[] = [
  {
    question: "How does the $1 first month work?",
    answer:
      "New Regular customers pay $1 for their first month, then $9/month from the second month onwards. The offer applies to new customers only.",
  },
  {
    question: "Can I cancel?",
    answer:
      "Yes, anytime. Cancelling stops the next charge; you keep access to the paid limits until the end of the period you have already paid for.",
  },
  {
    question: "Do yearly plans renew automatically?",
    answer:
      "Yes. A yearly plan charges once when you subscribe and again twelve months later unless you cancel first. You can cancel from your account at any time.",
  },
  {
    question: "What happens to my files when a session ends?",
    answer:
      "Converted files live on your own device: Vidshift never uploads your source, so there is nothing stored on our side to expire.",
  },
  {
    question: "A payment question I can't find here",
    answer:
      "Write to us through the form on the contact page with the date and amount of the charge, and we will answer as fast as we can.",
  },
];

export function PricingPage({ content: page }: NativeRouteProps) {
  const [plansSection, comparisonSection, faqSection] = page.sections;

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <SiteHeader config={siteConfig} />

      <main id="main" className="container page pricing-page">
        <header className="page-head">
          <h1>{page.h1}</h1>
          <p className="lede">{HERO_TEXT}</p>
        </header>

        <section
          className="section"
          id={plansSection.id}
          aria-labelledby={`${plansSection.id}-h`}
        >
          <h2 id={`${plansSection.id}-h`}>{plansSection.title}</h2>
          <Prose>{PLAN_TERMS}</Prose>
          <div className="tier-grid">
            {PLAN_CARDS.map((card) => (
              <article
                className={`tier-card${card.featured ? " featured" : ""}`}
                key={card.name}
              >
                <h3>{card.name}</h3>
                <p className="price-line">
                  <strong>{card.figure}</strong>
                  <span>{card.beside}</span>
                </p>
                <Prose>{card.body}</Prose>
                <a
                  className={
                    card.cta.primary ? "btn btn-primary tier-cta" : "btn-mp3 tier-cta"
                  }
                  href={card.cta.href}
                >
                  {card.cta.label}
                </a>
              </article>
            ))}
          </div>
        </section>

        <section
          className="section"
          id={comparisonSection.id}
          aria-labelledby={`${comparisonSection.id}-h`}
        >
          <h2 id={`${comparisonSection.id}-h`}>{comparisonSection.title}</h2>
          <Prose>{COMPARISON_BODY}</Prose>
          <div
            className="compare-wrap"
            role="region"
            aria-label={COMPARISON_CAPTION}
            tabIndex={0}
          >
            <table className="data-table compare">
              <caption>{COMPARISON_CAPTION}</caption>
              <thead>
                <tr>
                  <th scope="col">&nbsp;</th>
                  {COMPARISON_COLUMNS.map((column) => (
                    <th scope="col" key={column}>
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {COMPARISON_ROWS.map((row) => {
                  const icon = entityIconPath(row.recordKey);
                  const paddingCells =
                    COMPARISON_COLUMNS.length - (row.cells.length - 1);
                  return (
                    <tr key={row.cells[0]}>
                      <th scope="row">
                        {icon ? (
                          <img
                            src={icon}
                            alt=""
                            aria-hidden="true"
                            style={{
                              width: 18,
                              height: 18,
                              verticalAlign: "-3px",
                              marginRight: 6,
                            }}
                          />
                        ) : null}
                        {row.cells[0]}
                      </th>
                      {row.cells.slice(1).map((cell, i) => (
                        <td key={i}>{cell}</td>
                      ))}
                      {paddingCells > 0
                        ? Array.from({ length: paddingCells }, (_, i) => (
                            <td key={`pad-${i}`} />
                          ))
                        : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section
          className="section"
          id={faqSection.id}
          aria-labelledby={`${faqSection.id}-h`}
        >
          <h2 id={`${faqSection.id}-h`}>{faqSection.title}</h2>
          <Prose>{FAQ_BODY}</Prose>
          {FAQ_ITEMS.map((item) => (
            <details key={item.question} className="faq-item">
              <summary>{item.question}</summary>
              <div className="faq-body">
                <Prose>{item.answer}</Prose>
              </div>
            </details>
          ))}
        </section>

        <section className="section closing" aria-labelledby="closing-h">
          <h2 id="closing-h">Try the free converter</h2>
          <p>Every plan runs the same browser converter. Start with the free one and see.</p>
          <a className="btn btn-primary" href="/">
            Convert a video now
          </a>
        </section>
      </main>

      <SiteFooter config={siteConfig} />
    </>
  );
}
