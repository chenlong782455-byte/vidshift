import { siteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { ConverterTool } from "@/components/native/ConverterTool";
import { CopyProse, CopyInline } from "@/components/CopyProse";
import type { NativeRouteProps } from "@/components/native/registry";

export default function HomePage({ content }: NativeRouteProps) {
  const t = uiStringsFor("en");
  return (
    <>
      <SiteHeader config={siteConfig} />
      <main>
        <div className="page">
          <h1 className="tool-title">{content.h1}</h1>
          <section id="converter" className="bench" data-tool data-tool-output aria-label="MOV to MP4 converter">
            <ConverterTool t={t} />
          </section>
          <CopyProse text={content.heroText} className="lede" />
          <figure className="hero-figure">
            <img
              src="/images/hero-late-desk.png"
              alt="Late at night, someone waits while their laptop converts a video, the screen glowing in a dark room"
              loading="lazy"
            />
            <figcaption>Where most conversions happen: your own machine, after midnight, while you get on with something else.</figcaption>
          </figure>
          {content.sections
          .filter((section) => section.id !== "convert-another-file")
          .map((section) => (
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
          <section id="convert-another-file" className="below">
            <h2>Convert another file</h2>
            <p>The same converter is still at the top of this page. Choose the next iPhone MOV and take another MP4.</p>
            <p>
              <a href="#converter">Convert another file</a>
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
