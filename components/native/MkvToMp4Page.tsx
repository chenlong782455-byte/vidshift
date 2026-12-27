import { siteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { ConverterTool } from "@/components/native/ConverterTool";
import { CopyProse } from "@/components/CopyProse";
import type { NativeRouteProps } from "@/components/native/registry";

/** MKV files use the site's existing converter, framed for this page. */
export default function MkvToMp4Page({ content }: NativeRouteProps) {
  const t = uiStringsFor("en");
  const updated = siteConfig.routes.find((route) => route.path === "/mkv-to-mp4/")?.lastModified ?? "2026-12-23";
  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <div className="page">
          <h1 className="gate-title">{content.h1}</h1>
          <p className="hint tool-page-hint">
            Pick an MKV. The result is an MP4 you can play on this device. Nothing is uploaded.
          </p>
          <section id="converter" className="bench" data-tool data-tool-output aria-label="MKV to MP4 converter">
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
              {section.id === "audio-track" ? section.body.split("\n\n").map((paragraph) => (
                paragraph.includes("\n") ? (
                  <div className="ss-scroll" key={paragraph}>
                    <table>
                      <tbody>
                        {paragraph.split("\n").map((row) => {
                          const [label, value] = row.split(": ");
                          return <tr key={label}><th scope="row">{label}</th><td>{value}</td></tr>;
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : <CopyProse key={paragraph} text={paragraph} />
              )) : <CopyProse text={section.body} />}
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
