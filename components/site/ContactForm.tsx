"use client";

import { useState } from "react";

// The contact form: posts to the site's own Worker, which stores the message
// in D1 and answers whether it was kept. The status line is the contract's
// <p data-shipsite-status role="status" aria-live="polite">.
const STRINGS = {
  name: "Message",
  email: "Your email",
  message: "Your message",
  send: "Send message",
  sending: "Sending…",
};

export function ContactForm({ labels }: { labels?: Partial<typeof STRINGS> }) {
  const label = { ...STRINGS, ...labels };
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setStatus(label.sending);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "X-Requested-With": "fetch" },
        body: JSON.stringify({
          email: String(data.get("email") ?? ""),
          message: String(data.get("message") ?? ""),
        }),
      });
      const out = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (res.ok && out.ok) {
        setStatus("Message stored. You'll hear back at the address you gave.");
        form.reset();
      } else {
        setStatus(out.error ?? "The message could not be stored. Please try again.");
      }
    } catch {
      setStatus("The message could not be sent. Check your connection and try again.");
    }
    setBusy(false);
  }

  return (
    <form className="contact-form" data-shipsite-contact onSubmit={onSubmit}>
      <div className="field">
        <label htmlFor="contact-email">{label.email}</label>
        <input id="contact-email" type="email" name="email" required autoComplete="email" />
      </div>
      <div className="field">
        <label htmlFor="contact-message">{label.message}</label>
        <textarea id="contact-message" name="message" rows={6} required />
      </div>
      <button type="submit" className="btn-primary" disabled={busy} aria-busy={busy}>
        {busy ? label.sending : label.send}
      </button>
      <p className="form-status" data-shipsite-status role="status" aria-live="polite">
        {status}
      </p>
    </form>
  );
}
