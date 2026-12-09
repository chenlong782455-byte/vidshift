// Site event helper (events contract, owner-accounts.md): every named event goes to
// the site's own Worker route POST /api/_site/events, which stores it in D1
// (migrations/0003_events.sql, table shipsite_events). Client-side only.

export type EventProps = Record<string, string | number | boolean | undefined>;

export function track(name: string, props: EventProps = {}): void {
  if (typeof window === "undefined") return;
  const body = JSON.stringify({
    name,
    path: location.pathname,
    ts: new Date().toISOString(),
    props,
  });
  try {
    void fetch("/api/_site/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      keepalive: true,
    });
  } catch {
    // A lost analytics event never disturbs the visitor.
  }
}
