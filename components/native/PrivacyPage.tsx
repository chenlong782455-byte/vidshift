import { siteConfig } from "@/lib/site-config";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { CopyProse } from "@/components/CopyProse";
import type { NativeRouteProps } from "@/components/native/registry";



// A legal page: plain, one reading column, one date. Same skeleton as terms,
// different page (its own length, its own schema object).
export default function PrivacyPage({ content }: NativeRouteProps) {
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
