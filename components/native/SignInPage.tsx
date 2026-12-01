"use client";

import { useEffect, useState } from "react";
import type { SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { renderCopy } from "../../lib/render-copy";

export function SignInPage({ config, content }: { config: SiteConfig; content: PageContent }) {
  const primary = content.ctas?.find((cta) => cta.primary) ?? content.ctas?.[0];
  const [ready, setReady] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/config")
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { sign_in_ready?: boolean } | null) => {
        if (!cancelled) setReady(body?.sign_in_ready === true);
      })
      .catch(() => {
        if (!cancelled) setReady(false);
      })
      .finally(() => {
        if (!cancelled) setChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <SiteHeader config={config} />
      <main id="main" className="signin-main">
        <div className="wrap signin-layout">
          <header className="page-heading signin-heading">
            <h1>{renderCopy(content.h1, "signin-h1")}</h1>
            <p className="lede">{renderCopy(content.heroText || "", "signin-hero")}</p>
            {primary ? (
              ready ? (
                <a className="button primary google-button" href="/api/auth/google/start" data-shipsite-google-login>
                  {primary.label}
                </a>
              ) : (
                <button className="button primary google-button" type="button" data-shipsite-google-login disabled aria-disabled="true">
                  {checked ? "Sign-in coming soon" : primary.label}
                </button>
              )
            ) : null}
          </header>
          <div className="signin-copy">
            {content.sections.map((section) => (
              <section className="content-section signin-card" id={section.id} key={section.id}>
                <h2>{section.title}</h2>
                {section.body ? <p>{renderCopy(section.body, section.id)}</p> : null}
                {section.items ? (
                  <div className="notes-grid">
                    {section.items.map((item) => (
                      <article key={item.title}>
                        <h3>{item.title}</h3>
                        <p>{renderCopy(item.body, `${section.id}-${item.title}`)}</p>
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
