import { siteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { ConverterTool } from "@/components/native/ConverterTool";
import { CopyProse, CopyInline } from "@/components/CopyProse";
import { Section } from "@/components/Layout";
import { SectionTable } from "@/components/native/section-table";
import type { NativeRouteProps } from "@/components/native/registry";

export default function HomePage({ content }: NativeRouteProps) {
  const t = uiStringsFor("en");
  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <div className="page">
          <section id="converter" className="bench" data-tool data-tool-output aria-label="MOV to MP4 converter">
            <h1 className="gate-title">{content.h1}</h1>
            <ConverterTool t={t} />
          </section>
          <div className="ss-container">
            <CopyProse text={content.heroText} className="lede" />
          </div>
          {content.sections.map((section) => {
            const list = section.items ? (
              <ul>
                {section.items.map((item) => (
                  <li key={item.title}>
                    <strong>{item.title}</strong> — <CopyInline text={item.body} />
                  </li>
                ))}
              </ul>
            ) : section.steps ? (
              <ol>
                {section.steps.map((item) => (
                  <li key={item.title}>
                    <strong>{item.title}</strong> — <CopyInline text={item.body} />
                  </li>
                ))}
              </ol>
            ) : null;
            const aside = section.id === "formats" ? (
              <SectionTable table={section.table} />
            ) : section.id === "batch" ? (
              <table>
                <caption>Files in one conversion</caption>
                <thead>
                  <tr><th>Plan</th><th>Files</th><th>Each file</th></tr>
                </thead>
                <tbody>
                  <tr><td>Free</td><td>1</td><td>200 MB</td></tr>
                  <tr><td>Regular</td><td>10</td><td>1 GB</td></tr>
                  <tr><td>Studio</td><td>30</td><td>2 GB</td></tr>
                </tbody>
              </table>
            ) : section.id === "when-it-fails" ? (
              <table>
                <caption>What to check first</caption>
                <thead>
                  <tr><th>Sign</th><th>What it means</th></tr>
                </thead>
                <tbody>
                  <tr><td>Store lock</td><td>Not unlocked here</td></tr>
                  <tr><td>Will not play</td><td>Download is incomplete</td></tr>
                  <tr><td>Over the limit</td><td>Refused before start</td></tr>
                </tbody>
              </table>
            ) : null;
            return (
              <Section
                key={section.id}
                id={section.id === "converter" ? "converter-output" : section.id}
                title={section.title}
                className="below"
                aside={aside}
              >
                <CopyProse text={section.body} />
                {list}
                {section.id !== "formats" && <SectionTable table={section.table} />}
              </Section>
            );
          })}
          {(content.faq ?? []).length > 0 ? (
            <Section
              id="faq"
              title="Questions people ask"
              className="below"
              aside={
                <table>
                  <caption>Answers at a glance</caption>
                  <thead>
                    <tr><th>Question</th><th>Short answer</th></tr>
                  </thead>
                  <tbody>
                    <tr><td>Phone and computer</td><td>H.264 and AAC in MP4</td></tr>
                    <tr><td>Sound</td><td>First readable track kept</td></tr>
                    <tr><td>Watermark</td><td>Not added, not removed</td></tr>
                    <tr><td>Phone</td><td>Same job in this browser</td></tr>
                    <tr><td>Storage</td><td>Not kept after the tab closes</td></tr>
                  </tbody>
                </table>
              }
            >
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
            </Section>
          ) : null}
          <section className="closing-cta ss-container">
            <p>
              Ready to convert? <a href="#converter">Choose a video first</a>
            </p>
          </section>
          <p className="page-updated">
            Last updated <time dateTime="2026-12-13">2026-12-13</time>
          </p>
        </div>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
