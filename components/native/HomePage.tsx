import type { SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { ConverterTool } from "./ConverterTool";
import { renderCopy } from "../../lib/render-copy";
import { uiStringsFor } from "../../lib/ui-strings";

export function HomePage({ config, content }: { config: SiteConfig; content: PageContent }) {
  return (
    <>
      <SiteHeader config={config} currentPath="/" />
      <main id="main">
        <section className="hero home-hero" aria-labelledby="hero-title">
          <div className="container hero-grid">
            <p className="updated"><time dateTime="2026-12-01">Updated 1 December 2026</time></p>
            <ConverterTool
              strings={uiStringsFor("en")}
              title={content.h1}
              lede={content.heroText ?? ""}
            />
            <p className="format-back">
              <a href="/convert-video-to-mp4/">Which source formats can become MP4</a>
            </p>
          </div>
        </section>

        <div className="container home-sections">
          {(content.sections ?? []).map((section, index) => (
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
              {section.table ? <div className="table-scroll"><table className="compare-table"><caption>{section.table.caption}</caption><thead><tr>{section.table.columns.map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead><tbody>{section.table.rows.map(row => <tr key={row.cells[0]}><th scope="row">{row.cells[0]}</th>{row.cells.slice(1).map((cell, i) => <td key={i}>{cell}</td>)}</tr>)}</tbody></table></div> : null}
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
        </div>
      </main>
      <SiteFooter config={config} currentPath="/" />
    </>
  );
}
