import type { NativeRouteProps } from "./registry.tsx";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import { Prose } from "./prose.tsx";

export function LegalPage({ content: page }: NativeRouteProps) {
  const ctas = page.ctas ?? [];

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <SiteHeader config={siteConfig} />

    <main id="main" className="container page legal-page">
      <header className="page-head page-head-narrow">
        <h1>{page.h1}</h1>
        <p className="lede">{page.heroText}</p>
      </header>

      {page.sections.map((section) => (
        <section
          className="section section-narrow"
          key={section.id}
          id={section.id}
          aria-labelledby={`${section.id}-h`}
        >
          <h2 id={`${section.id}-h`}>{section.title}</h2>
          <Prose>{section.body ?? ""}</Prose>
        </section>
      ))}

      {(page.faq ?? []).length ? (
        <section className="section section-narrow" id="faq" aria-labelledby="faq-h">
          <h2 id="faq-h">Questions</h2>
          {page.faq?.map((item) => (
            <details key={item.question} className="faq-item">
              <summary>{item.question}</summary>
              <div className="faq-body">
                <Prose>{item.answer}</Prose>
              </div>
            </details>
          ))}
        </section>
      ) : null}

      {ctas.length ? (
        <section className="section closing" aria-labelledby="closing-h">
          <h2 id="closing-h">Back to the converter</h2>
          {ctas.map((cta) => (
            <a className={cta.primary ? "btn btn-primary" : "link-quiet"} href={cta.href} key={cta.href}>
              {cta.label}
            </a>
          ))}
        </section>
      ) : null}
    </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
