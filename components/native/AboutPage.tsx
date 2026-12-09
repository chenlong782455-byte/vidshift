import { siteConfig } from "@/lib/site-config";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { CopyProse } from "@/components/CopyProse";
import type { NativeRouteProps } from "@/components/native/registry";



export default function AboutPage({ content }: NativeRouteProps) {
  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <section className="page-hero with-photo">
          <div className="container about-hero-grid">
            <div>
              <h1>{content.h1}</h1>
              <CopyProse text={content.heroText} className="lede" />
            </div>
            <figure className="hero-figure">
              {/* The desk where the site is built and its conversion tested — the work, not a stock mood. */}
              <img src="/images/desk-transfer-night.png" alt="A laptop on a desk at night, running a video conversion" width={1200} height={800} loading="lazy" />
            </figure>
          </div>
        </section>

        <div className="container prose-stack">
          {content.sections.map((s) => (
            <section key={s.id} id={s.id} className="copy-section">
              <h2>{s.title}</h2>
              <CopyProse text={s.body} />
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
          <section className="closing-cta">
            <p>
              Curious what it does? <a href="/#converter">Open the converter</a> or <a href="/contact/">write to the owner</a>.
            </p>
          </section>
        </div>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
