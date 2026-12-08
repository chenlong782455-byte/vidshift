import { siteConfig } from "@/lib/site-config";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { ConverterTool } from "./ConverterTool";
import { uiStringsFor } from "../../lib/ui-strings";
import { CopySectionBody, PageFaq, Paragraphs, renderCopy, type CopySection } from "./copy-blocks";
import content from "../../content/tool-video-to-mp4.json";

export default function ConvertVideoToMp4Page() {
  const strings = uiStringsFor("en");
  const sections = (content.sections || []) as CopySection[];
  const faq = content.faq || [];
  return (
    <div className="page">
      <a className="skip-link" href="#main">
        {strings.skip}
      </a>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <div className="stage">
          <div className="stage-inner">
            <div className="hero-col">
              <h1 id="hero-title" className="hero-title">
                {content.h1}
              </h1>
              <p className="hero-lede">{renderCopy(content.heroText)}</p>
            </div>
            <div className="tool-col">
              <div className="tool-frame">
                <ConverterTool strings={strings} title={undefined} lede={undefined} />
              </div>
              <p className="hero-note">{strings.toolHint}</p>
            </div>
          </div>
        </div>
        {sections.map((section) => (
          <section className="page-section" id={section.id} key={section.id}>
            <div className="section-inner">
              <h2>{section.title}</h2>
              <CopySectionBody section={section} />
              {section.id === "closing" && (
                <p>
                  <a className="button button-primary" href="#tool">
                    Convert a video to MP4 now
                  </a>
                </p>
              )}
            </div>
          </section>
        ))}
        <PageFaq faq={faq} title="Questions about converting video to MP4" />
      </main>
      <SiteFooter />
    </div>
  );
}
