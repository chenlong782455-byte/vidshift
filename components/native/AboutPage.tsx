import { siteConfig } from "@/lib/site-config";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { CopyProse } from "@/components/CopyProse";
import type { NativeRouteProps } from "@/components/native/registry";
import "@/app/about.css";

export default function AboutPage({ content }: NativeRouteProps) {
  const [does, doesNot, ...rest] = content.sections;

  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main" className="about-page">
        <section className="about-hero">
          <div className="container about-hero-grid">
            <div>
              <p className="about-kicker">Independent converter</p>
              <h1>{content.h1}</h1>
              <CopyProse text={content.heroText} className="lede" />
              <p className="about-updated">
                Last updated <time dateTime="2026-12-16">16 December 2026</time>
              </p>
              <p className="about-actions">
                <a className="about-btn" href="/#converter">Open the converter</a>
                <a className="about-link" href="/contact/">Write to the owner</a>
              </p>
            </div>
            <figure className="about-figure">
              <img
                src="/images/desk-transfer-night.png"
                alt="A desk at night: hands hold a phone beside a laptop, the conversion staying on the machine in front of you"
                width={1184}
                height={864}
              />
              <figcaption>Built and tested at this desk. The file stays on the machine that converts it.</figcaption>
            </figure>
          </div>
        </section>

        <div className="container about-body">
          <div className="about-split">
            {does ? (
              <section id={does.id} className="about-card about-card-does">
                <h2>{does.title}</h2>
                {does.image ? (
                  <figure className="about-inline">
                    <img src={does.image.src} alt={does.image.alt} width={1184} height={864} />
                    {does.image.credit ? (
                      <figcaption>
                        {does.image.sourceUrl ? (
                          <a href={does.image.sourceUrl}>{does.image.credit}</a>
                        ) : (
                          does.image.credit
                        )}
                      </figcaption>
                    ) : null}
                  </figure>
                ) : null}
                <CopyProse text={does.body} />
                {does.items ? (
                  <ul className="about-points">
                    {does.items.map((it) => (
                      <li key={it.title}>
                        <strong>{it.title}</strong>
                        <CopyProse text={it.body} />
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ) : null}
            {doesNot ? (
              <section id={doesNot.id} className="about-card about-card-not">
                <h2>{doesNot.title}</h2>
                <CopyProse text={doesNot.body} />
                {doesNot.items ? (
                  <ul className="about-points">
                    {doesNot.items.map((it) => (
                      <li key={it.title}>
                        <strong>{it.title}</strong>
                        <CopyProse text={it.body} />
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ) : null}
          </div>

          {rest.map((s) => (
            <section key={s.id} id={s.id} className="about-block">
              <h2>{s.title}</h2>
              <CopyProse text={s.body} />
            </section>
          ))}

          <section className="about-close">
            <p>
              Ready to convert? <a href="/#converter">Open the converter</a> and drop in the video.
            </p>
          </section>
        </div>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
