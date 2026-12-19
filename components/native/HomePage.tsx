import { siteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { ConverterTool } from "@/components/native/ConverterTool";
import { CopyProse, CopyInline } from "@/components/CopyProse";
import { SectionTable } from "@/components/native/section-table";
import type { NativeRouteProps } from "@/components/native/registry";

export default function HomePage({ content }: NativeRouteProps) {
  const t = uiStringsFor("en");
  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <div className="page">
          <section id="converter" className="bench" data-tool data-tool-output aria-label="MOV to MP4 converter">
            <h1 className="gate-title">{content.h1}</h1>
            <ConverterTool t={t} />
          </section>
          <CopyProse text={content.heroText} className="lede" />
          {content.sections.map((section) => (
            <section className="below" key={section.id} id={section.id}>
              <h2>{section.title}</h2>
              <CopyProse text={section.body} />
              {section.items && (
                <ul>
                  {section.items.map((item) => (
                    <li key={item.title}>
                      <strong>{item.title}</strong> — <CopyInline text={item.body} />
                    </li>
                  ))}
                </ul>
              )}
              {section.steps && (
                <ol>
                  {section.steps.map((item) => (
                    <li key={item.title}>
                      <strong>{item.title}</strong> — <CopyInline text={item.body} />
                    </li>
                  ))}
                </ol>
              )}
              <SectionTable table={section.table} />
            </section>
          ))}
          {(content.faq ?? []).length > 0 ? (
            <section id="faq" className="below">
              <h2>Questions people ask</h2>
              <dl className="faq-list">
                {(content.faq ?? []).map((q) => (
                  <div key={q.question} className="faq-item">
                    <dt>{q.question}</dt>
                    <dd>
                      <CopyProse text={q.answer} />
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}
          <section className="closing-cta">
            <p>
              Ready to convert? <a href="#converter">Choose a video first</a>
            </p>
          </section>
          <p className="page-updated">
            Last updated <time dateTime="2026-12-13">2026-12-13</time>
          </p>
        </div>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
