import { handlePay } from "./payments.mjs";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

/** Free-first launch: no account, no checkout. Contact messages are stored. */
export async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (!path.startsWith("/api/")) return null;

  if (path === "/api/health" && request.method === "GET") {
    return json({ ok: true });
  }

  if (path === "/api/auth/config" && request.method === "GET") {
    // Free-first launch: sign-in is not configured yet. The page's AccountArea
    // reads sign_in_ready and shows the signed-out state.
    return json({ sign_in_ready: false });
  }

  if (path.startsWith("/api/pay/")) {
    const paid = await handlePay(request, env, url);
    if (paid) return paid;
  }

  if (path.startsWith("/api/a")) {
    return json({ error: "not_open", reason: "free_first" }, 404);
  }

  if ((path === "/api/_site/contact" || path === "/api/contact") && request.method === "POST") {
    let body;
    try { body = await request.json(); } catch { return json({ error: "invalid" }, 400); }
    const text = (value) => typeof value === "string" ? value.trim() : "";
    const name = text(body?.name), email = text(body?.email), message = text(body?.message);
    if (!message || message.length > 8000 || name.length > 200 || email.length > 320 ||
        (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) || text(body?.website)) {
      return json({ error: "invalid" }, 400);
    }
    const id = "msg_" + crypto.randomUUID().replaceAll("-", "").slice(0, 16);
    try {
      const receipt = await env.DB.prepare("INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?, ?, ?, ?)")
        .bind(id, "/contact/", JSON.stringify({ name, email, message }), new Date().toISOString()).run();
      if (!receipt.success) throw new Error("store_failed");
      return json({ ok: true, stored: true, id });
    } catch {
      return json({ error: "not_stored" }, 503);
    }
  }

  if (path === "/api/_site/events" && request.method === "POST") {
    // Aggregate analytics events land in D1 (owner-accounts.md, "events").
    // The Worker alone may write billing events: a page POSTing one of the
    // four reserved names is refused, so a visitor cannot forge a purchase.
    let body;
    try { body = await request.json(); } catch { return json({ error: "invalid" }, 400); }
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const RESERVED = new Set(["purchase", "refund", "checkout_started", "checkout_completed"]);
    if (!name || name.length > 80 || RESERVED.has(name)) return json({ error: "invalid" }, 400);
    // Store the page that fired the event (body.path), never this route's own path.
    // A count of results is only honest if the row says which page produced it.
    const page = typeof body?.path === "string" ? body.path.trim() : "";
    const p = page.startsWith("/") && page.length <= 200 ? page : "/";
    let props = "{}";
    try { props = JSON.stringify(body?.props ?? {}); } catch { props = "{}"; }
    if (props.length > 4000) props = "{}";
    const id = "evt_" + crypto.randomUUID().replaceAll("-", "").slice(0, 16);
    // The visit id the page sent (owner-accounts.md: sid is the page's, never minted here).
    const sidRaw = typeof body?.sid === "string" ? body.sid.trim() : "";
    const sid = /^[A-Za-z0-9_-]{1,64}$/.test(sidRaw) ? sidRaw : "";
    try {
      const receipt = await env.DB.prepare(
        "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)",
      ).bind(id, name, p, props, new Date().toISOString(), sid).run();
      if (!receipt.success) throw new Error("store_failed");
      // Keep the table bounded: rows older than 90 days go on every write.
      await env.DB.prepare("DELETE FROM shipsite_events WHERE occurred_at < ?")
        .bind(new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString()).run();
      return json({ ok: true, stored: true, id });
    } catch {
      return json({ error: "not_stored" }, 503);
    }
  }

  if (path === "/api/conversion-proof" && request.method === "GET") {
    return conversionProof(env);
  }

  return json({ error: "not_found" }, 404);
}

// Trust proof for the pricing page (owner-accounts.md, "The page").
// Counts come only from rows the site itself stored. A zero stays zero.
// Reviews are counted only when the visitor opted in (props.consent "yes")
// after a successful convert. Nothing here invents a name, a quote or a user count.
const WEEK_MS = 7 * 24 * 3600 * 1000;

async function conversionProof(env) {
  const now = Date.now();
  const since = new Date(now - WEEK_MS).toISOString();
  const generatedAt = new Date(now).toISOString();
  let results = 0;
  let reviews = 0;
  if (env.DB) {
    try {
      const done = await env.DB.prepare(
        "SELECT COUNT(*) AS n FROM shipsite_events WHERE name = 'task_complete' AND occurred_at >= ?",
      ).bind(since).first();
      results = Number(done?.n) || 0;
      const shown = await env.DB.prepare(
        "SELECT COUNT(*) AS n FROM shipsite_events WHERE name = 'output_showcase' AND occurred_at >= ? AND json_extract(props, '$.consent') = 'yes'",
      ).bind(since).first();
      reviews = Number(shown?.n) || 0;
    } catch {
      results = 0;
      reviews = 0;
    }
  }
  // No offer deadline is set, so no countdown is served. A deadline that has
  // already passed is omitted rather than reset.
  return json({
    generatedAt,
    windowDays: 7,
    since,
    // Flat fields the conversion check reads, plus the blocks the pricing page renders.
    results,
    reviews,
    blocks: {
      results: { switch: "live", count: results, windowDays: 7 },
      reviews: { switch: reviews > 0 ? "live" : "hidden", count: reviews },
    },
  });
}
