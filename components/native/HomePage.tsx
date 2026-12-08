import { siteConfig } from "@/lib/site-config";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { ConverterTool } from "./ConverterTool";
import { renderCopy } from "./copy-blocks";
import { uiStringsFor } from "../../lib/ui-strings";
import content from "../../content/home.json";

type Item = { title: string; body: string };
type Section = {
  id: string;
  title: string;
  body?: string;
  items?: Item[] | string[];
  table?: { caption?: string; columns: string[]; rows: { cells: string[] }[] };
  image?: { src: string; alt: string; caption?: string };
};

function Paragraphs({ body }: { body: string }) {
  return (
    <>
      {body.split(/\n\n+/).map((para, i) => (
        <p key={i}>{renderCopy(para)}</p>
      ))}
    </>
  );
}

function Section({ section }: { section: Section }) {
  const items = (section.items || []).map((item) =>
    typeof item === "string" ? (JSON.parse(item) as Item) : item,
  );
  return (
    <section className="page-section" id={section.id} key={section.id}>
      <div className="section-inner">
        <h2>{section.title}</h2>
        {section.body ? <Paragraphs body={section.body} /> : null}
        {items.length > 0 && (
          <div className="point-grid">
            {items.map((item, i) => (
              <div className="point-card" key={i}>
                <h3>{item.title}</h3>
                <p>{renderCopy(item.body)}</p>
              </div>
            ))}
          </div>
        )}
        {section.table?.columns && section.table?.rows ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  {section.table.columns.map((h) => (
                    <th key={h} scope="col">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {section.table.rows.map((row, i) => (
                  <tr key={i}>
                    {row.cells.map((cell, j) => (
                      <td key={j}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {section.image ? (
          <figure className="section-figure">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={section.image.src} alt={section.image.alt} loading="lazy" />
            {section.image.caption ? <figcaption>{section.image.caption}</figcaption> : null}
          </figure>
        ) : null}
      </div>
    </section>
  );
}

export default function HomePage() {
  const strings = uiStringsFor("en");
  const sections = (content.sections || []) as Section[];
  const faq = (content as { faq?: { question: string; answer: string }[] }).faq || [];
  return (
    <div className="page">
      <a className="skip-link" href="#main">
        {strings.skip}
      </a>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <div className="stage">
          <div className="stage-inner">
            <div className="hero-col">
              <h1 id="hero-title" className="hero-title">
                {content.h1}
              </h1>
              <p className="hero-lede">{renderCopy(content.heroText)}</p>
              <figure className="hero-photo">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/mp4-scrub.png" alt="A person at a laptop in a dim room" />
                <figcaption>Everything happens on your own machine: the conversion and the playback both run on the device in front of you.</figcaption>
              </figure>
            </div>
            <div className="tool-col">
              <div className="tool-frame">
                <ConverterTool
                  strings={strings}
                  title={undefined}
                  lede={undefined}
                />
              </div>
              <p className="hero-note">{strings.toolHint}</p>
            </div>
          </div>
        </div>
        {sections.map((section) => (
          <Section section={section} key={section.id} />
        ))}
        {faq.length > 0 && (
          <section className="page-section" id="faq">
            <div className="section-inner">
              <h2>Questions people ask</h2>
              <div className="faq-list">
                {faq.map((item) => (
                  <details key={item.question}>
                    <summary>{item.question}</summary>
                    <p>{renderCopy(item.answer)}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
