import Link from "next/link";
import { renderCopy } from "../../lib/render-copy";
import type { SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { PLANS, PLAN_ORDER, money } from "../../lib/plans";

export function PricingPage({ config, content }: { config: SiteConfig; content: PageContent }) {
  const [plans, comparison] = content.sections ?? [];
  return <><SiteHeader config={config} currentPath="/pricing/"/><main id="main" className="pricing-main"><div className="container">
    <header className="page-heading pricing-heading"><h1 id="pricing-title">{content.h1}</h1><p className="lede">{content.heroText}</p></header>
    <h2>{plans?.title}</h2><p>{plans?.body}</p>
    <div id="plans" className="tier-grid">{PLAN_ORDER.map((id,i) => {
      const plan = PLANS[id];
      return <article key={id} data-shipsite-tier={id} className={`tier-card ${id === 'regular' ? 'recommended' : ''}`}>
        <div className="tier-label"><h2>{plans?.items?.[i]?.title ?? plan.name}</h2>{id === 'regular' && <span className="recommended-label">Recommended</span>}</div>
        <p className="tier-note">{plans?.items?.[i]?.body}</p>
        <p className="price price-line"><strong>{money(plan.monthly)}</strong> <span>/ month</span></p>
        <ul><li>{plan.files === 1 ? 'One file at a time' : `Up to ${plan.files} files per queue`}</li><li>{plan.size >= 1e9 ? `${plan.size/1e9} GB` : `${plan.size/1e6} MB`} per file</li></ul>
        {id === 'free' ? <Link className="button primary tier-cta" href="/#converter">Use the free converter</Link> : <span className="coming-soon">Coming soon</span>}
      </article>;
    })}</div>
    <div className="pricing-details"><section className="compare-section" id={comparison?.id}><h2>{comparison?.title}</h2><p>{comparison?.body}</p><table><caption className="sr-only">File limits by plan</caption><thead><tr>{comparison?.table?.columns?.map(c=><th key={c} scope="col">{c}</th>)}</tr></thead><tbody>{comparison?.table?.rows?.map((row,i)=><tr key={i}>{row.cells.map((c,j)=>j===0?<th scope="row" key={j}>{c}</th>:<td key={j}>{c}</td>)}</tr>)}</tbody></table></section>
    <section className="pricing-faq"><h2>Plan questions</h2>{content.faq?.map(q=><details key={q.question}><summary>{q.question}</summary><p>{renderCopy(q.answer, q.question)}</p></details>)}</section></div>
  </div></main><SiteFooter config={config}/></>;
}
