import type { SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { ConverterTool } from "./ConverterTool";
import { renderCopy } from "../../lib/render-copy";
import { uiStringsFor } from "../../lib/ui-strings";

export function HomePage({ config, content }: { config: SiteConfig; content: PageContent }) {
  const sections = content.sections ?? [];
  const finalAction = sections.find((section) => section.id === "back-to-converter");
  return (
    <>
      <SiteHeader config={config} currentPath="/" />
      <main id="main">
        <section className="hero home-hero" aria-labelledby="hero-title">
          <div className="container hero-grid">
            <p className="updated"><time dateTime="2026-12-03">Updated December 3, 2026</time></p>
            <ConverterTool
              strings={uiStringsFor("en")}
              title={content.h1}
              lede={content.heroText ?? ""}
            />
          </div>
        </section>

        <div className="container home-sections">
          {sections.filter((section) => section !== finalAction).map((section, index) => (
            <section
              key={section.id}
              className={`copy-block copy-block-${section.id}`}
              id={section.id}
              aria-labelledby={`section-${section.id}`}
            >
              <div className="section-heading">
                <h2 id={`section-${section.id}`}>{section.title}</h2>
                {section.body ? <p>{renderCopy(section.body, section.id)}</p> : null}
              </div>
              {section.steps ? (
                <ol className="step-list">
                  {section.steps.map((step) => (
                    <li key={step.title}>
                      <strong>{step.title}</strong>
                      <span>{renderCopy(step.body ?? "", `${section.id}-${step.title}`)}</span>
                    </li>
                  ))}
                </ol>
              ) : null}
              {section.items ? (
                <div className="format-grid">
                  {section.items.map((item) => (
                    <article className="format-item" key={item.title}>
                      <h3>{item.title}</h3>
                      <span>{renderCopy(item.body ?? "", `${section.id}-${item.title}`)}</span>
                    </article>
                  ))}
                </div>
              ) : null}
            </section>
          ))}
          <section className="faq-section" aria-labelledby="faq-title">
            <h2 id="faq-title">Questions before you convert</h2>
            <div className="faq-list">
              {(content.faq ?? []).map((item, index) => (
                <details key={item.question} open={index === 0}>
                  <summary>{item.question}</summary>
                  <p>{renderCopy(item.answer, `faq-${index}`)}</p>
                </details>
              ))}
            </div>
          </section>
          {finalAction && (
            <section id={finalAction.id} className="copy-block copy-block-back-to-converter" aria-labelledby="final-action-title">
              <div className="section-heading">
                <h2 id="final-action-title">{finalAction.title}</h2>
                <a href="#converter">{finalAction.body}</a>
              </div>
            </section>
          )}
        </div>
      </main>
      <SiteFooter config={config} currentPath="/" />
    </>
  );
}
