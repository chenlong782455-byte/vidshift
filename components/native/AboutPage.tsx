import { siteConfig } from "@/lib/site-config";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { uiStringsFor } from "../../lib/ui-strings";
import { CopySectionBody, renderCopy, type CopySection } from "./copy-blocks";
import content from "../../content/about.json";

export default function AboutPage() {
  const strings = uiStringsFor("en");
  const sections = (content.sections || []) as CopySection[];
  return (
    <div className="page">
      <a className="skip-link" href="#main">
        {strings.skip}
      </a>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <div className="stage page-hero">
          <div className="stage-inner">
            <div className="hero-col">
              <h1 id="hero-title" className="hero-title">
                {content.h1}
              </h1>
              <p className="hero-lede">{renderCopy(content.heroText)}</p>
            </div>
          </div>
        </div>
        {sections.map((section) => (
          <section className="page-section prose-section" id={section.id} key={section.id}>
            <div className="section-inner">
              <h2>{section.title}</h2>
              <CopySectionBody section={section} />
            </div>
          </section>
        ))}
        <section className="page-section closing-section" id="closing">
          <div className="section-inner">
            <h2>Convert a video now</h2>
            <p>
              <a className="button button-primary" href="/convert-video-to-mp4/">
                Convert a video to MP4 now
              </a>
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
