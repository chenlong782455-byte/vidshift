import type { SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { renderCopy } from "../../lib/render-copy";

export function AboutPage({ config, content }: { config: SiteConfig; content: PageContent }) {
  const primary = content.ctas?.find((cta) => cta.primary) ?? content.ctas?.[0];
  return (
    <>
      <SiteHeader config={config} />
      <main id="main" className="about-main">
        <div className="wrap">
          <header className="page-heading about-heading">
            <h1>{renderCopy(content.h1, "about-h1")}</h1>
            <p className="lede">{renderCopy(content.heroText || "", "about-hero")}</p>
            {primary ? (
              <a className="button primary" href={primary.href}>
                {primary.label}
              </a>
            ) : null}
          </header>
          <div className="about-ledger">
            {content.sections.map((section, index) => (
              <section className={`about-section about-section-${index + 1}`} id={section.id} key={section.id}>
                <h2>{section.title}</h2>
                {section.body ? <p>{renderCopy(section.body, section.id)}</p> : null}
                {section.steps ? (
                  <ol className="step-list">
                    {section.steps.map((step) => (
                      <li key={step.title}>
                        <h3>{step.title}</h3>
                        <p>{renderCopy(step.body, `${section.id}-${step.title}`)}</p>
                      </li>
                    ))}
                  </ol>
                ) : null}
                {section.items ? (
                  <div className="notes-grid">
                    {section.items.map((item) => (
                      <article key={item.title}>
                        <h3>{item.title}</h3>
                        <p>{renderCopy(item.body, `${section.id}-${item.title}`)}</p>
                      </article>
                    ))}
                  </div>
                ) : null}
              </section>
            ))}
          </div>
          {content.faq?.length ? (
            <section className="faq-section" aria-labelledby="about-faq">
              <h2 id="about-faq">Common questions</h2>
              {content.faq.map((item) => (
                <details key={item.question}>
                  <summary>{item.question}</summary>
                  <p>{renderCopy(item.answer, item.question)}</p>
                </details>
              ))}
            </section>
          ) : null}
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
