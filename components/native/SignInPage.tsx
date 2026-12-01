"use client";

import { useEffect, useState } from "react";
import type { SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { renderCopy } from "../../lib/render-copy";

export function SignInPage({ config, content }: { config: SiteConfig; content: PageContent }) {
  const [account, setAccount] = useState<{ email?: string; plan?: string | null } | null>(null);
  const [ready, setReady] = useState<boolean | null>(null);
  useEffect(() => {
    fetch("/api/auth/config").then((r) => r.json()).then((d) => setReady(Boolean(d.sign_in_ready))).catch(() => setReady(false));
    fetch("/api/auth/me").then((r) => r.ok ? r.json() : null).then(setAccount).catch(() => setAccount(null));
  }, []);
  return <><SiteHeader config={config} /><main className="signin-main"><div className="wrap signin-layout">
    <section className="signin-card" aria-labelledby="signin-title"><div className="ticket-stub" aria-hidden="true">VS</div><div><h1 id="signin-title">{renderCopy(content.h1, "signin-h1")}</h1><p className="lede">{renderCopy(content.heroText || "", "signin-hero")}</p>
      {account ? <div className="account-summary" role="status"><strong>Signed in as {account.email}</strong><p>{account.plan ? `Your ${account.plan} plan is ready.` : "No paid plan is attached to this account."}</p><a className="button secondary" href="/api/pay/portal" data-shipsite-billing-portal>Manage or cancel your plan</a><button className="quiet-link" type="button" onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); setAccount(null); }}>Sign out</button></div> : <a className="google-button" href="/api/auth/google/start?next=/sign-in/" data-shipsite-google-login><span aria-hidden="true">G</span>Continue with Google</a>}
      <p className="form-status" role="status">{ready === false && !account ? "Google sign-in is not connected yet. The free converter still works without an account." : ""}</p>
    </div></section>
    <div className="signin-copy">{content.sections.map((section) => <section className="content-section" id={section.id} key={section.id}><h2>{section.title}</h2>{section.body ? <p>{renderCopy(section.body, section.id)}</p> : null}{section.items ? <div className="notes-grid">{section.items.map((item) => <article key={item.title}><h3>{item.title}</h3><p>{renderCopy(item.body, item.title)}</p></article>)}</div> : null}</section>)}</div>
  </div></main><SiteFooter config={config} /></>;
}
