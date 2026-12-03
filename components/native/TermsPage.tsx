import type { SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { renderCopy } from "../../lib/render-copy";

export function TermsPage({ config, content }: { config: SiteConfig; content: PageContent }) {
  return <><SiteHeader config={config} /><main id="main" className="legal-main terms-main"><div className="wrap"><header className="page-heading terms-heading"><h1>{renderCopy(content.h1, "terms-h1")}</h1><p className="lede">{renderCopy(content.heroText || "", "terms-hero")}</p><p><a className="text-link" href="/pricing/">See plans and billing</a> · <a className="text-link" href="/contact/">Ask a billing question</a></p></header><div className="terms-sections">{content.sections.map((section) => <section id={section.id} key={section.id}><div className="terms-section-title"><h2>{section.title}</h2></div><div className="terms-section-body">{section.body ? <p>{renderCopy(section.body, section.id)}</p> : null}{section.items ? <div className="notes-grid">{section.items.map((item) => <article key={item.title}><h3>{item.title}</h3><p>{renderCopy(item.body, item.title)}</p></article>)}</div> : null}</div></section>)}</div></div></main><SiteFooter config={config} /></>;
}
