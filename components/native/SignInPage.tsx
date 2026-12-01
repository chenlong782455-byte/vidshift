"use client";

import type { SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { renderCopy } from "../../lib/render-copy";

export function SignInPage({ config, content }: { config: SiteConfig; content: PageContent }) {
  return <><SiteHeader config={config} /><main className="signin-main"><div className="wrap signin-layout">
    <section className="signin-card" aria-labelledby="signin-title"><div className="ticket-stub" aria-hidden="true">VS</div><div><h1 id="signin-title">{renderCopy(content.h1, "signin-h1")}</h1><p className="lede">{renderCopy(content.heroText || "", "signin-hero")}</p>
      <p className="coming-soon">Coming soon. Nothing to buy yet, and free conversion needs no account.</p>
    </div></section>
    <div className="signin-copy">{content.sections.map((section) => <section className="content-section" id={section.id} key={section.id}><h2>{section.title}</h2>{section.body ? <p>{renderCopy(section.body, section.id)}</p> : null}{section.items ? <div className="notes-grid">{section.items.map((item) => <article key={item.title}><h3>{item.title}</h3><p>{renderCopy(item.body, item.title)}</p></article>)}</div> : null}</section>)}</div>
  </div></main><SiteFooter config={config} /></>;
}
