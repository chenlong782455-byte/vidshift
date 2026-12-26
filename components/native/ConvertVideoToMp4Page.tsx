import { siteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { ConverterTool } from "@/components/native/ConverterTool";
import { CopyProse } from "@/components/CopyProse";
import { SectionTable } from "@/components/native/section-table";
import type { NativeRouteProps } from "@/components/native/registry";


export default function ConvertVideoToMp4Page({ content }: NativeRouteProps) {
  const t = uiStringsFor("en");
  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <div className="page">
          <h1 className="gate-title">{content.h1}</h1>
          <p className="hint tool-page-hint">Convert in this browser: turn the MOV into a playable MP4. Nothing leaves this device.</p>
          <section id="converter" className="bench" data-tool data-tool-output aria-label="MOV to MP4 converter">
            <ConverterTool t={t} pageHint="" />
          </section>
          <CopyProse text={content.heroText} className="lede" />
          {content.sections.map((s) => (
            <section key={s.id} id={s.id} className="copy-section">
              <h2>{s.title}</h2>
              <CopyProse text={s.body} />
              {s.steps ? (
                <ol className="ss-points">
                  {s.steps.map((st, i) => (
                    <li key={i}>
                      <strong className="ss-point-title">{st.title}</strong>
                      <CopyProse text={st.body} className="step-body" />
                    </li>
                  ))}
                </ol>
              ) : null}
              {s.items ? (
                <ul className="point-list">
                  {s.items.map((it, i) => (
                    <li key={i}>
                      <strong>{it.title}</strong>
                      <CopyProse text={it.body} className="point-body" />
                    </li>
                  ))}
                </ul>
              ) : null}
              <SectionTable table={s.table} />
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
              Ready to convert? <a href="#converter">Choose a video first</a>
            </p>
          </section>
        </div>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
