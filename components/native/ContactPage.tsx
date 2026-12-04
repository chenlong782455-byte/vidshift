"use client";

import { FormEvent, useId, useState } from "react";
import type { SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { renderCopy } from "../../lib/render-copy";
import { uiStringsFor } from "../../lib/ui-strings";

type ToolState = "idle" | "working" | "success" | "error";

export function ContactPage({ config, content }: { config: SiteConfig; content: PageContent }) {
  const strings = uiStringsFor(config.language);
  const formId = useId();
  const nameId = `${formId}-name`;
  const emailId = `${formId}-email`;
  const messageId = `${formId}-message`;
  const websiteId = `${formId}-website`;
  const statusId = `${formId}-status`;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<ToolState>("idle");
  const [status, setStatus] = useState("");
  const [reason, setReason] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim().replace(/\s+/g, " ");
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();
    if (website.trim()) {
      setState("error");
      setReason("rejected");
      setStatus(strings.contactError);
      return;
    }
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setState("error");
      setReason("invalid-email");
      setStatus(strings.contactEmailInvalid);
      return;
    }
    if (!trimmedMessage) {
      setState("error");
      setReason("message-short");
      setStatus(strings.contactMessageShort);
      return;
    }
    setState("working");
    setReason("");
    setStatus(strings.contactSending);
    try {
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          message: trimmedMessage,
          website: "",
        }),
      });
      const result = (await response.json().catch(() => ({}))) as { stored?: boolean; ok?: boolean; error?: string };
      if (result.error === "invalid") {
        setState("error");
        setReason("invalid");
        setStatus(strings.contactError);
        return;
      }
      if (response.ok && result.ok === true && result.stored === true) {
        setState("success");
        setReason("");
        setStatus(strings.contactSent);
        setName("");
        setEmail("");
        setMessage("");
        return;
      }
      setState("error");
      setReason("not_stored");
      setStatus(strings.contactError);
    } catch {
      setState("error");
      setReason("not_stored");
      setStatus(strings.contactError);
    }
  }

  return (
    <>
      <SiteHeader config={config} />
      <main id="main" className="contact-main">
        <div className="wrap contact-layout">
          <div className="contact-intro">
            <h1>{renderCopy(content.h1, "contact-h1")}</h1>
            <p className="lede">{renderCopy(content.heroText || "", "contact-hero")}</p>
          </div>
          <form
            className="contact-form"
            data-capability="contact-message"
            data-operation="text-transform"
            data-state={state}
            data-task-reason={reason || undefined}
            data-shipsite-contact
            onSubmit={submit}
            noValidate
          >
            <h2>Send a message</h2>
            <label htmlFor={messageId}>{strings.contactMessage}</label>
            <textarea
              id={messageId}
              name="message"
              data-tool-input="message"
              required
              aria-invalid={reason === "message-short" || undefined}
              aria-describedby={reason === "message-short" ? statusId : undefined}
              rows={7}
              maxLength={8000}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />
            <label htmlFor={nameId}>{strings.contactName}</label>
            <input
              id={nameId}
              name="name"
              type="text"
              autoComplete="name"
              maxLength={200}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <label htmlFor={emailId}>{strings.contactEmail}</label>
            <input
              id={emailId}
              name="email"
              aria-invalid={reason === "invalid-email" || undefined}
              aria-describedby={reason === "invalid-email" ? statusId : undefined}
              type="email"
              autoComplete="email"
              maxLength={320}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <div hidden>
              <label htmlFor={websiteId}>Website</label>
              <input
                id={websiteId}
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(event) => setWebsite(event.target.value)}
              />
            </div>
            <div className="capability-actions">
              <button className="button primary" type="submit" data-jtbd-action="send" disabled={state === "working"}>
                {state === "working" ? strings.contactSending : strings.contactSend}
              </button>
            </div>
            <p id={statusId} data-shipsite-status data-tool-output role="status" aria-live="polite">
              {status}
            </p>
          </form>
          <div className="contact-sections">
            {content.sections.map((section) => (
              <section className="content-section" id={section.id} key={section.id}>
                <h2>{section.title}</h2>
                {section.body ? <p>{renderCopy(section.body, section.id)}</p> : null}
                {section.items ? (
                  <div className="notes-grid">
                    {section.items.map((item) => (
                      <article key={item.title}>
                        <h3>{item.title}</h3>
                        <p>{renderCopy(item.body, item.title)}</p>
                      </article>
                    ))}
                  </div>
                ) : null}
              </section>
            ))}
          </div>
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
