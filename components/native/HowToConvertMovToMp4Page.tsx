import { siteConfig } from "@/lib/site-config";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { CopyProse } from "@/components/CopyProse";
import type { NativeRouteProps } from "@/components/native/registry";

export default function HowToConvertMovToMp4Page({ content }: NativeRouteProps) {
  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <section className="page-hero">
          <div className="container">
            <h1>{content.h1}</h1>
            <CopyProse text={content.heroText} className="lede" />
            {content.ctas.length > 0 ? (
              <p>
                {content.ctas.map((cta) => (
                  <a key={cta.href} className="btn-primary" href={cta.href}>
                    {cta.label}
                  </a>
                ))}
              </p>
            ) : null}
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
              Ready to convert?{" "}
              <a href="/convert-video-to-mp4/">Open the converter</a>
            </p>
          </section>
        </div>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
