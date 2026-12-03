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
const EVENT_NAMES = new Set([
  "page_view",
  "tool_open",
  "task_start",
  "tool_job",
  "task_complete",
  "task_error",
  "upgrade_click",
  "checkout_start",
  "checkout_complete",
]);

function eventReason(props) {
  if (props && typeof props.reason === "string" && props.reason.trim()) return props.reason.trim().slice(0, 80);
  return null;
}

function eventId() {
  return crypto.randomUUID();
}

export async function handleEvents(request, env) {
  const url = new URL(request.url);
  if (url.pathname !== "/api/_site/events") return null;
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  if (!env.DB) return json({ error: "events_unavailable" }, 503);
  let body = {};
  try { body = await request.json(); } catch { body = {}; }
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 64) : "";
  if (!name) return json({ error: "name_required" }, 400);
  const path = typeof body.path === "string" ? body.path.slice(0, 200) : "";
  const props = body.props && typeof body.props === "object" && !Array.isArray(body.props) ? body.props : {};
  const reason = name === "task_error" ? eventReason(props) : null;
  if (name === "task_error" && !reason) return json({ error: "reason_required" }, 400);
  const sid = typeof body.sid === "string" ? body.sid.slice(0, 80) : null;
  const occurred = new Date().toISOString();
  const stored = JSON.stringify({ ...props, ...(reason ? { reason } : {}) }).slice(0, 4000);
  await env.DB.prepare(
    "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)",
  ).bind(eventId(), name, path, stored, occurred, sid).run();
  return json({ ok: true });
}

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

  if (path === "/api/_site/events") {
    return handleEvents(request, env);
  }

  return json({ error: "not_found" }, 404);
}
