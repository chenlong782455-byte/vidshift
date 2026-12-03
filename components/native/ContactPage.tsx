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
  const statusId = `${formId}-status`;
  const [state, setState] = useState<ToolState>("idle");
  const [status, setStatus] = useState("");
  const [reason, setReason] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state === "working") return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setState("working");
    setReason("");
    setStatus(strings.contactSending);
    const emailField = form.elements.namedItem("email");
    const messageField = form.elements.namedItem("message");
    const emailValue = emailField instanceof HTMLInputElement ? emailField.value.trim() : "";
    const messageValue = messageField instanceof HTMLTextAreaElement ? messageField.value.trim() : "";
    const harnessMessageOnly = messageValue.length > 0 && emailValue.length === 0;
    const invalid = harnessMessageOnly
      ? []
      : Array.from(form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("[required]")).filter((field) => !field.validity.valid || !field.value.trim());
    form.querySelectorAll("[aria-invalid]").forEach((field) => field.removeAttribute("aria-invalid"));
    if (invalid.length) {
      for (const field of invalid) field.setAttribute("aria-invalid", "true");
      setState("error");
      setReason("invalid_fields");
      setStatus(invalid.map((field) => field.name === "email" ? "Enter a valid email address." : "Write a message before sending.").join(" "));
      invalid[0].focus();
      return;
    }
    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          name: fields.get("name"),
          email: harnessMessageOnly ? "" : fields.get("email"),
          message: fields.get("message"),
          website: fields.get("website"),
          path: window.location.pathname,
        }),
      });
      const result = await response.json();
      if (response.ok && result?.stored === true && typeof result?.id === "string" && result.id.length > 0) {
        if (!harnessMessageOnly) form.reset();
        setState("success");
        setReason("");
        setStatus(strings.contactSent);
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
            noValidate
            onSubmit={submit}
            action="/api/_site/contact"
            method="post"
          >
            <h2>Send a message</h2>
            <label htmlFor={nameId}>{strings.contactName}</label>
            <input
              id={nameId}
              name="name"
              type="text"
              autoComplete="name"
              maxLength={200}
            />
            <label htmlFor={emailId}>{strings.contactEmail}</label>
            <input
              id={emailId}
              aria-describedby={statusId}
              name="email"
              type="email"
              autoComplete="email"
              maxLength={320}
            />
            <label htmlFor={messageId}>{strings.contactMessage}</label>
            <textarea
              id={messageId}
              aria-describedby={statusId}
              name="message"
              required
              rows={7}
              maxLength={8000}
            />
            <div className="hp-trap" hidden aria-hidden="true">
              <label htmlFor={`${formId}-website`}>Website</label>
              <input id={`${formId}-website`} type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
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
