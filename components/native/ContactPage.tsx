"use client";

import { FormEvent, useState } from "react";
import type { SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { renderCopy } from "../../lib/render-copy";

export function ContactPage({ config, content }: { config: SiteConfig; content: PageContent }) {
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setSending(true); setStatus("Sending your message…");
    try {
      const response = await fetch("/api/_site/contact", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ name: data.get("name"), email: data.get("email"), message: data.get("message"), website: data.get("website") }) });
      const result = await response.json() as { stored?: boolean; error?: string };
      if (!response.ok || !result.stored) throw new Error(result.error || "not_stored");
      setStatus("Message stored. Please include the reply address you actually check.");
      form.reset();
    } catch { setStatus("The message was not stored. Check your connection and try again."); }
    finally { setSending(false); }
  }
  return <><SiteHeader config={config} /><main className="contact-main"><div className="wrap contact-layout">
    <div className="contact-intro"><h1>{renderCopy(content.h1, "contact-h1")}</h1><p className="lede">{renderCopy(content.heroText || "", "contact-hero")}</p><div className="contact-direct"><h2>Email Vidshift</h2><a className="contact-email" href="mailto:hello@vidshift.tools">hello@vidshift.tools</a><p>Include the source format, device and player, and whether picture, sound or sync failed. Never attach the original video.</p></div></div>
    <form className="contact-form" data-shipsite-contact onSubmit={submit}><h2>Send a message</h2><label>Name <input name="name" type="text" autoComplete="name" maxLength={200} required /></label><label>Email for a reply <input name="email" type="email" autoComplete="email" maxLength={320} required /></label><label>Message <textarea name="message" rows={7} minLength={10} maxLength={8000} required /></label><div className="sr-only" aria-hidden="true"><label>Website <input name="website" type="text" tabIndex={-1} autoComplete="off" /></label></div><button className="button primary" type="submit" disabled={sending}>{sending ? "Sending…" : "Send message"}</button><p data-shipsite-status role="status" aria-live="polite">{status}</p></form>
    <div className="contact-sections">{content.sections.map((section) => <section className="content-section" id={section.id} key={section.id}><h2>{section.title}</h2>{section.body ? <p>{renderCopy(section.body, section.id)}</p> : null}{section.items ? <div className="notes-grid">{section.items.map((item) => <article key={item.title}><h3>{item.title}</h3><p>{renderCopy(item.body, item.title)}</p></article>)}</div> : null}</section>)}</div>
  </div></main><SiteFooter config={config} /></>;
}
