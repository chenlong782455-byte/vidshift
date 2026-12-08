import type { ReactNode } from "react";

/** Frozen copy is plain markdown-lite: [label](href) links and **bold**. Turn them into elements. */
export function renderCopy(text: string): ReactNode {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (link) {
      const [, label, href] = link;
      return (
        <a key={i} href={href}>
          {label}
        </a>
      );
    }
    const bold = /^\*\*([^*]+)\*\*$/.exec(part);
    if (bold) return <strong key={i}>{bold[1]}</strong>;
    return <span key={i}>{part}</span>;
  });
}

export type CopyItem = { title?: string; body?: string };
export type CopySection = {
  id: string;
  title?: string;
  body?: string;
  items?: CopyItem[] | string[];
  table?: { caption?: string; columns: string[]; rows: { cells: string[] }[] };
  image?: { src: string; alt: string; caption?: string };
};

export function Paragraphs({ body }: { body: string }) {
  return (
    <>
      {body.split(/\n\n+/).map((para, i) => (
        <p key={i}>{renderCopy(para)}</p>
      ))}
    </>
  );
}

/** One approved section of a content page, rendered from content/<key>.json in its own order. */
export function CopySectionBody({ section }: { section: CopySection }) {
  const items = (section.items || []).map((item) =>
    typeof item === "string" ? (JSON.parse(item) as CopyItem) : item,
  );
  return (
    <>
      {section.body ? <Paragraphs body={section.body} /> : null}
      {items.length > 0 && (
        <div className="point-grid">
          {items.map((item, i) => (
            <div className="point-card" key={i}>
              {item.title ? <h3>{item.title}</h3> : null}
              {item.body ? <p>{renderCopy(item.body)}</p> : null}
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
    </>
  );
}

export function PageFaq({ faq, title }: { faq: { question: string; answer: string }[]; title: string }) {
  if (!faq.length) return null;
  return (
    <section className="page-section" id="faq">
      <div className="section-inner narrow">
        <h2>{title}</h2>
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
  );
}

export type PageHeaderProps = { h1: string; heroText?: string; eyebrow?: string; children?: ReactNode };

/** A plain content page's hero: the h1 and one line, on the page ground. */
export function PageHero({ h1, heroText, eyebrow }: PageHeaderProps) {
  return (
    <div className="stage page-hero">
      <div className="stage-inner">
        <div className="hero-col">
          {eyebrow ? <p className="hero-eyebrow">{eyebrow}</p> : null}
          <h1 id="hero-title" className="hero-title">
            {h1}
          </h1>
          {heroText ? <p className="hero-lede">{renderCopy(heroText)}</p> : null}
        </div>
      </div>
    </div>
  );
}
