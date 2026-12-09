"use client";

// The owner's analytics, loaded from lib/site-config.json (key analyticsTags),
// on the production build only. Shipsite keeps analyticsTags current from the
// owner's settings, so an id change never needs a code change: every id below
// is read from the config, never written or taken from the environment.
// (These ids are the owner's public measurement identifiers, not secrets.)

import { useEffect } from "react";
import { siteConfig } from "../lib/site-config";

type AnalyticsTags = {
  ga4?: string;
  clarity?: string;
  gtm?: string;
  cloudflare?: string;
  plausible?: { src?: string; domain?: string };
};

type AnalyticsWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  clarity?: ((...args: unknown[]) => void) & { q?: unknown[] };
};

function appendScript(src: string, attributes?: Record<string, string>) {
  const script = document.createElement("script");
  script.src = src;
  script.async = true;
  for (const [name, value] of Object.entries(attributes ?? {})) {
    script.setAttribute(name, value);
  }
  document.head.appendChild(script);
}

export function Analytics() {
  useEffect(() => {
    // A preview (workers.dev) build never loads measurement; only the
    // workflow's explicit NEXT_PUBLIC_BUILD_ENV=production compile does.
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;

    const tags = siteConfig.analyticsTags;
    if (!tags) return;
    const win = window as AnalyticsWindow;

    // Google Analytics 4 (gtag.js).
    if (tags.ga4) {
      win.dataLayer = win.dataLayer || [];
      win.gtag = function gtag() {
        win.dataLayer!.push(arguments);
      };
      win.gtag("js", new Date());
      win.gtag("config", tags.ga4);
      appendScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.ga4)}`);
    }

    // Microsoft Clarity.
    if (tags.clarity) {
      const existing = win.clarity;
      if (!existing) {
        const clarity: NonNullable<AnalyticsWindow["clarity"]> = (...args: unknown[]) => {
          clarity.q = clarity.q || [];
          clarity.q.push(args);
        };
        win.clarity = clarity;
      }
      appendScript(`https://www.clarity.ms/tag/${encodeURIComponent(tags.clarity)}`);
    }

    // Google Tag Manager.
    if (tags.gtm) {
      win.dataLayer = win.dataLayer || [];
      win.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      appendScript(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tags.gtm)}`);
    }

    // Cloudflare Web Analytics.
    if (tags.cloudflare) {
      appendScript("https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }),
      });
    }

    // Plausible (the script address is the config's own, never written here).
    if (tags.plausible?.src) {
      const attributes: Record<string, string> = {};
      if (tags.plausible.domain) attributes["data-domain"] = tags.plausible.domain;
      appendScript(tags.plausible.src, attributes);
    }
  }, []);

  return null;
}
