"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import siteConfig from "../../lib/site-config.json";

type EventProps = Record<string, string | number | boolean | null>;

type ShipsiteEvent = {
  name: string;
  path: string;
  at: string;
  props?: EventProps;
};

declare global {
  interface Window {
    __shipsiteEvents?: ShipsiteEvent[];
    gtag?: (...args: unknown[]) => void;
    plausible?: (name: string, options?: { props?: EventProps }) => void;
    clarity?: (...args: unknown[]) => void;
  }
}

const PRODUCTION = process.env.NEXT_PUBLIC_BUILD_ENV === "production";
const ATTEMPT_ID = `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 10)}`.slice(0, 16);
let started = false;

function analyticsTags(): Record<string, string> {
  const tags = (siteConfig as { analyticsTags?: Record<string, string> }).analyticsTags;
  return tags && typeof tags === "object" ? tags : {};
}

function entranceProps(): EventProps {
  if (typeof document === "undefined") return { entrance: true };
  const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  const referrerHost = document.referrer ? new URL(document.referrer, location.href).host : "";
  const external = !document.referrer || referrerHost !== location.host;
  const reloaded = nav?.type === "reload";
  return { entrance: external && !reloaded };
}

export function reportEvent(name: string, props: EventProps = {}): void {
  if (typeof window === "undefined") return;
  const path = window.location.pathname || "/";
  const at = new Date().toISOString();
  const payload: EventProps = { ...props, attempt_id: ATTEMPT_ID };
  if (name === "task_start") {
    if (started) payload.retry = true;
    started = true;
  }
  const event: ShipsiteEvent = { name, path, at, props: payload };
  window.__shipsiteEvents = window.__shipsiteEvents ?? [];
  window.__shipsiteEvents.push(event);

  if (PRODUCTION) {
    const tags = analyticsTags();
    if (tags.gaId && typeof window.gtag === "function") window.gtag("event", name, payload);
    if (tags.plausibleDomain && typeof window.plausible === "function") window.plausible(name, { props: payload });
    if (tags.clarityId && typeof window.clarity === "function") {
      window.clarity("event", name);
      window.clarity("set", "funnel_step", name);
    }
  }

  const body = JSON.stringify({ name, path, props: payload });
  const blob = new Blob([body], { type: "application/json" });
  if (typeof navigator.sendBeacon === "function" && navigator.sendBeacon("/api/_site/events", blob)) return;
  void fetch("/api/_site/events", { method: "POST", body, keepalive: true, headers: { "content-type": "application/json" } })
    .then((response) => response.body?.cancel())
    .catch(() => undefined);
}

export function SiteAnalytics() {
  const pathname = usePathname() || "/";
  useEffect(() => {
    reportEvent("page_view", entranceProps());
  }, [pathname]);
  return null;
}
