import type { SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { ConverterTool } from "./ConverterTool";
import { renderCopy } from "../../lib/render-copy";
import { uiStringsFor } from "../../lib/ui-strings";

export function ConvertVideoPage({ config, content }: { config: SiteConfig; content: PageContent }) {
  return (
    <>
      <SiteHeader config={config} currentPath="/convert-video-to-mp4/" />
      <main id="main">
        <section className="hero home-hero" aria-labelledby="hero-title">
          <div className="container hero-grid">
            <ConverterTool
              strings={uiStringsFor("en")}
              title={content.h1}
              lede={content.heroText ?? ""}
            />
            <p className="format-back">
              <a href="/">Back to the MOV converter</a>
            </p>
          </div>
        </section>

        <div className="container home-sections">
          {(content.sections ?? []).map((section) => (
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
            <h2 id="faq-title">Before you choose a file</h2>
            <div className="faq-list">
              {(content.faq ?? []).map((item, index) => (
                <details key={item.question} open={index === 0}>
                  <summary>{item.question}</summary>
                  <p>{renderCopy(item.answer, `faq-${index}`)}</p>
                </details>
              ))}
            </div>
            <p>
              <a href="/#converter">Convert a MOV on the home page</a>
            </p>
          </section>
        </div>
      </main>
      <SiteFooter config={config} currentPath="/convert-video-to-mp4/" />
    </>
  );
}
