"use client";

import { useState } from "react";

const initialStatus = "";

export function ContactForm() {
  const [status, setStatus] = useState(initialStatus);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setStatus("Sending…");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: String(data.get("email") ?? ""),
          message: String(data.get("message") ?? ""),
        }),
      });
      const result = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (response.ok && result.ok) {
        setStatus("Message stored. We read every message and reply by email.");
        form.reset();
      } else {
        setStatus(result.error ? `Could not store the message: ${result.error}` : "Could not store the message. Please try again.");
      }
    } catch {
      setStatus("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="contact-form" data-shipsite-contact onSubmit={submit}>
      <div className="contact-field">
        <label htmlFor="contact-email">Your email, for the reply</label>
        <input
          id="contact-email"
          type="email"
          name="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
        />
      </div>
      <div className="contact-field">
        <label htmlFor="contact-message">Your message</label>
        <textarea
          id="contact-message"
          name="message"
          required
          rows={6}
          placeholder="What you converted, how big the file was, and what went wrong."
        />
      </div>
      <button type="submit" className="btn btn-primary" disabled={busy} aria-busy={busy}>
        {busy ? "Sending…" : "Send the message"}
      </button>
      <p data-shipsite-status role="status" aria-live="polite" className="contact-status">
        {status}
      </p>
    </form>
  );
}
