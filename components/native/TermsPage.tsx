import { siteConfig } from "@/lib/site-config";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { CopyProse } from "@/components/CopyProse";
import type { NativeRouteProps } from "@/components/native/registry";



// Legal page, same family as privacy but its own page: eleven sections set in
// the same one-column stack, with its own schema date.
export default function TermsPage({ content }: NativeRouteProps) {
  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <div className="container legal-page">
          <header className="legal-head">
            <h1>{content.h1}</h1>
            <CopyProse text={content.heroText} className="lede" />
            {content.schema?.dateModified ? (
              <p className="small-print">
                Last updated <time dateTime={String(content.schema.dateModified)}>{String(content.schema.dateModified)}</time>
              </p>
            ) : null}
          </header>
          <div className="prose-stack">
            {content.sections.map((s) => (
              <section key={s.id} id={s.id} className="copy-section">
                <h2>{s.title}</h2>
                <CopyProse text={s.body} />
              </section>
            ))}
          </div>
        </div>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
