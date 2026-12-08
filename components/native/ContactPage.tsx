"use client";

import { useState, type FormEvent } from "react";
import type { NativeRouteProps } from "./registry.tsx";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import { Prose } from "./prose.tsx";

type FieldErrors = { email?: string; message?: string };

export function ContactPage({ content: page }: NativeRouteProps) {
  const [status, setStatus] = useState("");
  const [statusTone, setStatusTone] = useState<"idle" | "ok" | "bad">("idle");
  const [sending, setSending] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [whatSection, notHandledSection] = page.sections;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();
    const errors: FieldErrors = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = "Enter the email address the reply should go to.";
    }
    if (!message) {
      errors.message = "Write your message.";
    }
    setFieldErrors(errors);
    if (errors.email || errors.message) {
      setStatusTone("bad");
      setStatus("The message was not sent. Fix the highlighted fields and send it again.");
      return;
    }
    setSending(true);
    setStatusTone("idle");
    setStatus("Sending…");
    try {
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.get("name"),
          email,
          message,
          website: data.get("website"),
        }),
      });
      const result = (await response.json()) as { ok?: boolean; error?: string };
      if (response.ok && result.ok) {
        setStatusTone("ok");
        setStatus("Message stored. We read every message and reply to the address you left.");
        form.reset();
      } else {
        setStatusTone("bad");
        setStatus("The message could not be stored just now. Please try again in a moment.");
      }
    } catch {
      setStatusTone("bad");
      setStatus("The message could not be sent. Check your connection and try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <SiteHeader config={siteConfig} />

    <main className="container page contact-page">
      <header className="page-head">
        <h1>{page.h1}</h1>
        <p className="lede">{page.heroText}</p>
      </header>

      <section className="section" id={whatSection.id} aria-label="Write to us">
        <form
          className="contact-form"
          data-shipsite-contact
          data-tool-output="true"
          noValidate
          onSubmit={onSubmit}
        >
          <label htmlFor="cf-name">Your name</label>
          <input id="cf-name" name="name" type="text" autoComplete="name" />
          <label htmlFor="cf-email">Your email (for the reply)</label>
          <input
            id="cf-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            aria-invalid={fieldErrors.email ? true : undefined}
            aria-describedby={fieldErrors.email ? "cf-email-error" : undefined}
          />
          {fieldErrors.email ? (
            <p className="status-line bad" id="cf-email-error">
              {fieldErrors.email}
            </p>
          ) : null}
          <label htmlFor="cf-message">Your message</label>
          <textarea
            id="cf-message"
            name="message"
            rows={7}
            required
            aria-invalid={fieldErrors.message ? true : undefined}
            aria-describedby={fieldErrors.message ? "cf-message-error" : undefined}
          />
          {fieldErrors.message ? (
            <p className="status-line bad" id="cf-message-error">
              {fieldErrors.message}
            </p>
          ) : null}
          <input type="text" name="website" hidden autoComplete="off" tabIndex={-1} />
          <button className="btn btn-primary" type="submit" aria-busy={sending} disabled={sending}>
            Send message
          </button>
          <p
            data-shipsite-status
            role="status"
            aria-live="polite"
            className={
              "status-line" + (statusTone === "ok" ? " ok" : statusTone === "bad" ? " bad" : "")
            }
          >
            {status}
          </p>
        </form>

        <aside className="section-copy">
          <h2 id={`${whatSection.id}-h`}>{whatSection.title}</h2>
          <Prose>{whatSection.body ?? ""}</Prose>
          {whatSection.items?.length ? (
            <ul className="point-list">
              {whatSection.items.map((item) => (
                <li key={item.title}>
                  <strong>{item.title}</strong>
                  <Prose>{item.body}</Prose>
                </li>
              ))}
            </ul>
          ) : null}
        </aside>
      </section>

      <section className="section" id={notHandledSection.id} aria-labelledby={`${notHandledSection.id}-h`}>
        <h2 id={`${notHandledSection.id}-h`}>{notHandledSection.title}</h2>
        <div className="section-copy">
          <Prose>{notHandledSection.body ?? ""}</Prose>
        </div>
      </section>

      <section className="section closing">
        {page.ctas.map((cta) => (
          <a key={cta.href} className={cta.primary ? "btn btn-primary" : "btn btn-mp3"} href={cta.href}>
            {cta.label}
          </a>
        ))}
      </section>
    </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
