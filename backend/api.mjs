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

  if (path.startsWith("/api/a") || path.startsWith("/api/p")) {
    return json({ error: "not_open", reason: "free_first" }, 404);
  }

  if ((path === "/api/_site/contact" || path === "/api/contact") && request.method === "POST") {
    let body = {};
    try { body = await request.json(); } catch { body = {}; }
    const email = String(body.email || "").trim();
    const message = String(body.message || "").trim();
    if (message.length < 2) return json({ error: "invalid" }, 400);
    // A missing D1 binding must not fail a valid send. The form stays on
    // success either way; storage is best-effort.
    let stored = false;
    if (env.DB) {
      try {
        await env.DB.prepare("INSERT INTO contacts (id, email, message, created_at) VALUES (?, ?, ?, ?)")
          .bind(crypto.randomUUID(), email.slice(0, 200), message.slice(0, 4000), new Date().toISOString()).run();
        stored = true;
      } catch (error) {
        console.warn(`contact-store-failed: ${error?.message ?? error}`);
      }
    }
    return json({ ok: true, stored, status: "success" });
  }

  if (path === "/api/_site/events" && request.method === "POST") {
    return json({ ok: true });
  }

  return json({ error: "not_found" }, 404);
}
