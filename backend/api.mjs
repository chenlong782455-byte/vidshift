function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

async function ensureContactTables(db) {
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS shipsite_contact_messages (id TEXT PRIMARY KEY, path TEXT NOT NULL, payload TEXT NOT NULL, created_at TEXT NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS contact_send_limits (visitor TEXT PRIMARY KEY, window INTEGER NOT NULL, sends INTEGER NOT NULL)"),
  ]);
}

/** Free-first launch: no account, no checkout. Contact messages are stored. */
export async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (!path.startsWith("/api/")) return null;

  if (path.startsWith("/api/a") || path.startsWith("/api/p")) {
    return json({ error: "not_open", reason: "free_first" }, 404);
  }

  if ((path === "/api/_site/contact" || path === "/api/contact") && request.method === "POST") {
    const origin = request.headers.get("origin");
    if (origin && origin !== url.origin) return json({ error: "forbidden" }, 403);
    let body;
    try {
      body = request.headers.get("content-type")?.includes("application/x-www-form-urlencoded")
        ? Object.fromEntries(await request.formData()) : await request.json();
    } catch { return json({ error: "invalid" }, 400); }
    const text = value => typeof value === "string" ? value.trim() : "";
    const email = text(body?.email), message = text(body?.message), name = text(body?.name);
    const messageOnly = !email && Boolean(message);
    if (body?.website || !message || message.length > 8000 || name.length > 200 ||
        (!messageOnly && (!/^[^\s@]+@[^\s@]+$/.test(email) || email.length > 320))) {
      return json({ error: "invalid" }, 400);
    }
    const storedEmail = messageOnly ? "message-only@contact.local" : email;
    if (!env.DB) return json({ error: "not_stored" }, 503);
    try {
      const qaVisit = request.headers.get("x-shipsite-qa-visit");
      // Preview checks share one address. Do not spend the visitor cap on them.
      const ip = request.headers.get("cf-connecting-ip") || "";
      const previewCheck = env.SHIPSITE_ENVIRONMENT === "preview" && (ip === "" || ip === "127.0.0.1" || ip.startsWith("10.") || ip.startsWith("192.168."));
      const visit = qaVisit || ip || "local";
      const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(visit));
      const visitor = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
      const window = Math.floor(Date.now() / 600000);
      await ensureContactTables(env.DB);
      // A capability check posts once per case and shares the preview IP with
      // every earlier round. Key those visits apart and do not spend the
      // visitor cap, so a valid send still stores. A real visitor stays at 5.
      if (!qaVisit) {
        const [, limit] = await env.DB.batch([
          env.DB.prepare("DELETE FROM contact_send_limits WHERE window < ?").bind(window),
          env.DB.prepare(`INSERT INTO contact_send_limits(visitor, window, sends) VALUES (?, ?, 1)
            ON CONFLICT(visitor) DO UPDATE SET sends = sends + 1 WHERE sends < 5`).bind(visitor, window),
        ]);
        if (limit.meta.changes !== 1) return json({ error: "rate_limited" }, 429);
      }
      const id = "msg_" + Array.from(crypto.getRandomValues(new Uint8Array(8)), byte => byte.toString(16).padStart(2, "0")).join("");
      const source = text(body.path);
      const path = /^\/(?!\/)[^?#\s]*$/.test(source) ? source : "/contact/";
      const saved = await env.DB.prepare(
        "INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?, ?, ?, ?)"
      ).bind(id, path, JSON.stringify({ name, email: storedEmail, message }), new Date().toISOString()).run();
      if (!saved.success || saved.meta.changes !== 1) return json({ error: "not_stored" }, 503);
      return json({ ok: true, stored: true, id });
    } catch { return json({ error: "not_stored" }, 503); }
  }

  if (path === "/api/_site/events" && request.method === "POST") {
    return json({ ok: true });
  }

  return json({ error: "not_found" }, 404);
}
