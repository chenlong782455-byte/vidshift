import { siteConfig } from "@/lib/site-config";
import { SiteHeader, SiteFooter } from "../site/SiteChrome";
import { uiStringsFor } from "../../lib/ui-strings";
import { CopySectionBody, renderCopy, type CopySection } from "./copy-blocks";
import { ContactForm } from "./ContactForm";
import content from "../../content/contact.json";

export default function ContactPage() {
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
            <div className="hero-side">
              <div className="contact-card">
                <h2>Send a message</h2>
                <ContactForm label="Your message" />
              </div>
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
      </main>
      <SiteFooter />
    </div>
  );
}
