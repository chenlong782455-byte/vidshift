"use client";

// The owner's analytics tags (lib/site-config.json → analyticsTags), mounted
// once in app/layout.tsx. The component renders nothing: on the production
// build only, one useEffect appends each vendor's tag to document.head so a
// preview build loads no analytics at all. Every id comes from the config —
// Shipsite keeps analyticsTags current from the owner's settings, so a later
// id change needs no code change here.

import { useEffect } from "react";

import { siteConfig } from "@/lib/site-config";

type AnalyticsTags = {
  ga4?: string;
  clarity?: string;
  cloudflare?: string;
  gtm?: string;
  plausible?: { src?: string; domain?: string };
};

type GtagFn = (...args: unknown[]) => void;

type AnalyticsWindow = Window & {
  dataLayer?: unknown[];
  gtag?: GtagFn;
  clarity?: GtagFn & { q?: unknown[] };
};

function appendScript(src: string, attrs: Record<string, string> = {}) {
  const script = document.createElement("script");
  script.src = src;
  script.async = true;
  for (const [key, value] of Object.entries(attrs)) {
    script.setAttribute(key, value);
  }
  document.head.appendChild(script);
}

export default function Analytics() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;

    const tags = siteConfig.analyticsTags as AnalyticsTags | undefined;
    if (!tags) return;

    const w = window as AnalyticsWindow;

    // Google Analytics 4 (gtag.js)
    if (tags.ga4) {
      w.dataLayer = w.dataLayer || [];
      w.gtag = function gtag() {
        w.dataLayer!.push(arguments);
      };
      w.gtag("js", new Date());
      w.gtag("config", tags.ga4);
      appendScript(`https://www.googletagmanager.com/gtag/js?id=${tags.ga4}`);
    }

    // Microsoft Clarity
    if (tags.clarity) {
      w.clarity =
        w.clarity ||
        function clarity(...args: unknown[]) {
          const fn = w.clarity as (GtagFn & { q?: unknown[] }) | undefined;
          if (!fn) return;
          fn.q = fn.q || [];
          fn.q.push(args);
        };
      appendScript(`https://www.clarity.ms/tag/${tags.clarity}`);
    }

    // Google Tag Manager
    if (tags.gtm) {
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      appendScript(`https://www.googletagmanager.com/gtm.js?id=${tags.gtm}`);
    }

    // Cloudflare Web Analytics
    if (tags.cloudflare) {
      appendScript("https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }),
      });
    }

    // Plausible (self-hosted by the owner; src and domain both from the config)
    if (tags.plausible?.src) {
      appendScript(tags.plausible.src, {
        "data-domain": tags.plausible.domain ?? new URL(tags.plausible.src).hostname,
      });
    }
  }, []);

  return null;
}
