import { siteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { ConverterTool } from "@/components/native/ConverterTool";
import { CopyProse } from "@/components/CopyProse";
import type { NativeRouteProps } from "@/components/native/registry";


export default function ConvertVideoToMp4Page({ content }: NativeRouteProps) {
  const t = uiStringsFor("en");
  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <section className="page-hero">
          <div className="container">
            <h1>{content.h1}</h1>
            <CopyProse text={content.heroText} className="lede" />
          </div>
        </section>

        <section id="converter" className="tool-section" aria-label="MOV to MP4 converter">
          <div className="container">
            <ConverterTool t={t} />
          </div>
        </section>

        <div className="container prose-stack">
          {content.sections.map((s) => (
            <section key={s.id} id={s.id} className="copy-section">
              <h2>{s.title}</h2>
              <CopyProse text={s.body} />
              {s.steps ? (
                <ol className="step-list">
                  {s.steps.map((st, i) => (
                    <li key={i}>
                      <strong>{st.title}</strong>
                      <CopyProse text={st.body} className="step-body" />
                    </li>
                  ))}
                </ol>
              ) : null}
            </section>
          ))}
          {(content.faq ?? []).length > 0 ? (
            <section id="faq" className="copy-section">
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
              Ready to try it? <a href="#converter">Convert your MOV file now</a>
            </p>
            <p>
              Need the order for a phone clip that only plays on the phone?{" "}
              <a href="/how-to-convert-mov-to-mp4/">How to convert a phone MOV to an MP4 others can open</a>
            </p>
          </section>
        </div>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
