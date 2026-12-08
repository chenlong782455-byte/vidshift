import { siteConfig } from "@/lib/site-config";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { uiStringsFor } from "../../lib/ui-strings";
import { CopySectionBody, renderCopy, type CopySection } from "./copy-blocks";
import content from "../../content/privacy.json";

export default function PrivacyPage() {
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
        <div className="legal-wrap">
          {sections.map((section) => (
            <section className="legal-section" id={section.id} key={section.id}>
              <h2>{section.title}</h2>
              <CopySectionBody section={section} />
            </section>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
