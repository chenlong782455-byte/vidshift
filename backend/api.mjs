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

  if (path.startsWith("/api/a") || path.startsWith("/api/p")) {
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
    const p = path.length > 200 ? "/" : path;
    let props = "{}";
    try { props = JSON.stringify(body?.props ?? {}); } catch { props = "{}"; }
    if (props.length > 4000) props = "{}";
    const id = "evt_" + crypto.randomUUID().replaceAll("-", "").slice(0, 16);
    try {
      const receipt = await env.DB.prepare(
        "INSERT INTO shipsite_events (id, name, path, props, occurred_at) VALUES (?, ?, ?, ?, ?)",
      ).bind(id, name, p, props, new Date().toISOString()).run();
      if (!receipt.success) throw new Error("store_failed");
      // Keep the table bounded: rows older than 90 days go on every write.
      await env.DB.prepare("DELETE FROM shipsite_events WHERE occurred_at < ?")
        .bind(new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString()).run();
      return json({ ok: true, stored: true, id });
    } catch {
      return json({ error: "not_stored" }, 503);
    }
  }

  return json({ error: "not_found" }, 404);
}
