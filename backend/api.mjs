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

  // The page calls /api/auth/session once on mount. Free-first launch: Google
  // sign-in is dormant until the owner's client keys are on this Worker.
  if ((path === "/api/auth/config" || path === "/api/auth/session") && request.method === "GET") {
    return json({ configured: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET), signedIn: false });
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
    return json({ ok: true });
  }

  return json({ error: "not_found" }, 404);
}
