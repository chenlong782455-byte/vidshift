import type { NativeRouteProps } from "./registry";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import { Prose } from "./prose";

export function AboutPage({ content: page }: NativeRouteProps) {
  const sections = page.sections;
  const ctas = page.ctas ?? [];

  return (
    <>
      <SiteHeader config={siteConfig} />

    <main className="container page about-page">
      <header className="page-head">
        <h1>{page.h1}</h1>
        <p className="lede">{page.heroText}</p>
      </header>

      {sections.map((section) => (
        <section
          className="section"
          key={section.id}
          id={section.id}
          aria-labelledby={`${section.id}-h`}
        >
          <h2 id={`${section.id}-h`}>{section.title}</h2>
          <div className="section-copy">
            <Prose>{section.body ?? ""}</Prose>
          </div>
          {section.items?.length ? (
            <ul className="point-list">
              {section.items.map((item) => (
                <li key={item.title}>
                  <strong>{item.title}</strong>
                  <Prose>{item.body}</Prose>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ))}

      <section className="section closing" aria-labelledby="closing-h">
        <h2 id="closing-h">See it work</h2>
        <p>Convert a video in your browser and take the MP4 with you.</p>
        {ctas.map((cta) => (
          <a className={cta.primary ? "btn btn-primary" : "link-quiet"} href={cta.href} key={cta.href}>
            {cta.label}
          </a>
        ))}
      </section>
    </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
