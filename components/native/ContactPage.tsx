import { siteConfig } from "@/lib/site-config";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { CopyProse } from "@/components/CopyProse";
import { ContactForm } from "@/components/site/ContactForm";
import type { NativeRouteProps } from "@/components/native/registry";



export default function ContactPage({ content }: NativeRouteProps) {
  return (
    <>
      <SiteHeader config={siteConfig} />
      <main id="main">
        <header className="page-hero">
          <h1>{content.h1}</h1>
          <CopyProse text={content.heroText} className="lede" />
        </header>
        <p className="page-updated">
          Last updated <time dateTime="2026-12-16">2026-12-16</time>
        </p>

        <div className="container contact-layout">
          <div className="contact-form-col">
            <h2>Write to us</h2>
            <ContactForm
              labels={{
                name: "Message",
                email: "Your email",
                message: "Your message",
                send: "Send message",
                sending: "Sending…",
              }}
            />
          </div>
          <div className="contact-aside prose-stack">
            {content.sections.map((s) => (
              <section key={s.id} id={s.id} className="copy-section">
                <h3>{s.title}</h3>
                <CopyProse text={s.body} />
                {s.items ? (
                  <ul className="point-list">
                    {s.items.map((it, i) => (
                      <li key={i}>
                        <strong>{it.title}</strong>
                        <CopyProse text={it.body} className="point-body" />
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ))}
          </div>
        </div>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
