// The site's one event helper (owner-accounts.md, "events"). Every named event
// goes three ways: (1) pushed onto window.__shipsiteEvents, (2) to the analytics
// platforms the page loads, in production only, and (3) POSTed to the site's own
// Worker route /api/_site/events, which keeps it in D1 (table shipsite_events).
// This site measures in the "aggregate" mode: every event is an anonymous
// count — no sid, nothing kept in the browser to measure with.

export type EventProps = Record<string, string | number | boolean | undefined>;

declare global {
  interface Window {
    __shipsiteEvents?: Array<{ name: string; path: string; at: string; props?: EventProps }>;
    __shipsiteFunnel?: unknown;
  }
}

function analytics(name: string, props: EventProps): void {
  // Production only, and only when the owner has connected the platform.
  if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
  const w = window as unknown as Record<string, unknown>;
  if (typeof w.gtag === "function") (w.gtag as (...a: unknown[]) => void)("event", name, props);
  if (typeof w.plausible === "function") (w.plausible as (n: string, o: unknown) => void)(name, { props });
  if (typeof w.clarity === "function") {
    (w.clarity as (...a: unknown[]) => void)("event", name);
    (w.clarity as (...a: unknown[]) => void)("set", "funnel_step", name);
  }
}

export function track(name: string, props: EventProps = {}): void {
  if (typeof window === "undefined") return;
  const path = location.pathname;
  const at = new Date().toISOString();
  try {
    (window.__shipsiteEvents ??= []).push({ name, path, at, props });
  } catch {
    // never disturb the visitor
  }
  analytics(name, props);
  const body = JSON.stringify({ name, path, props });
  try {
    const url = "/api/_site/events";
    if (navigator.sendBeacon) {
      navigator.sendBeacon(url, new Blob([body], { type: "application/json" }));
    } else {
      // A fetch with keepalive whose response is never read stays open forever
      // and idle-waiters time out on every page: cancel the body.
      void fetch(url, { method: "POST", body, keepalive: true }).then((r) => r.body?.cancel());
    }
  } catch {
    // A lost analytics event never disturbs the visitor.
  }
}

// page_view on every page view; entrance:true when it opens a visit
// (empty or off-host referrer, and not a reload). Aggregate mode: nothing
// is kept in the browser for it.
export function trackPageView(): void {
  if (typeof window === "undefined") return;
  const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  const props: EventProps = {};
  if ((document.referrer === "" || (() => { try { return new URL(document.referrer).hostname !== location.hostname; } catch { return false; } })()) && nav?.type !== "reload") {
    props.entrance = true;
    if (document.referrer) {
      try {
        const host = new URL(document.referrer).hostname;
        if (host && host !== location.hostname) props.referrer = host;
      } catch { /* keep nothing */ }
    }
    const utm = new URLSearchParams(location.search).get("utm_source");
    if (utm) props.utm_source = utm;
  }
  track("page_view", props);
}
