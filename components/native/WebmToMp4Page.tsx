import { siteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { ConverterTool } from "@/components/native/ConverterTool";
import { CopyProse, CopyInline } from "@/components/CopyProse";
import type { NativeRouteProps } from "@/components/native/registry";

/** WebM screen recordings use the site's existing converter, framed for this page. */
export default function WebmToMp4Page({ content }: NativeRouteProps) {
  const t = uiStringsFor("en");
  const updated = siteConfig.routes.find((route) => route.path === "/webm-to-mp4/")?.lastModified ?? "2026-12-21";
  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <div className="page">
          <h1 className="gate-title">{content.h1}</h1>
          <p className="hint tool-page-hint">Convert a WebM screen recording to MP4 in this browser. The file stays on this device.</p>
          <section id="converter" className="bench" data-tool data-tool-output aria-label="WebM to MP4 converter">
            <ConverterTool t={t} pageHint="" />
          </section>
          <CopyProse text={content.heroText} className="lede" />
          {content.ctas?.length ? (
            <p className="page-actions">
              {content.ctas.map((cta) => (
                <a key={cta.href + cta.label} className={cta.primary ? "btn-primary" : "btn-quiet2"} href="#converter">
                  {cta.label}
                </a>
              ))}
            </p>
          ) : null}
          {content.sections.map((section) => (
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
            </section>
          ))}
          <section className="closing-cta">
            <p>
              Ready to convert? <a href="#converter">Choose a video first</a>
            </p>
          </section>
          <p className="page-updated">
            Last updated <time dateTime={updated}>{updated}</time>
          </p>
        </div>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
