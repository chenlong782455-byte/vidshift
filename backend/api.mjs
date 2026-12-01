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

  if (path === "/api/_site/contact" && request.method === "POST") {
    let body = {};
    try { body = await request.json(); } catch { body = {}; }
    const email = String(body.email || "").trim();
    const message = String(body.message || "").trim();
    if (!email.includes("@") || message.length < 2) return json({ error: "invalid" }, 400);
    if (!env.DB) return json({ error: "unavailable" }, 503);
    await env.DB.prepare("INSERT INTO contacts (id, email, message, created_at) VALUES (?, ?, ?, ?)")
      .bind(crypto.randomUUID(), email.slice(0, 200), message.slice(0, 4000), new Date().toISOString()).run();
    return json({ ok: true, stored: true });
  }

  if (path === "/api/_site/events" && request.method === "POST") {
    return json({ ok: true });
  }

  return json({ error: "not_found" }, 404);
}
