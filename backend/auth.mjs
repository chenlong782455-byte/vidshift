// Google sign-in for Vidshift. Session cookie is HttpOnly shipsite_session.
// A readable shipsite_session_hint cookie tells the header a session exists
// so a signed-out visit never logs a 401 from /api/auth/me.
import { planLimits } from "./plan-limits.mjs";

const COOKIE = "shipsite_session";
const HINT = "shipsite_session_hint";

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });
}

function cookieValue(request, name = COOKIE) {
  const header = request.headers.get("cookie") || "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) { try { return decodeURIComponent(rest.join("=")); } catch { return ""; } }
  }
  return "";
}

function sessionCookie(token, maxAge) {
  const base = `${COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
  return base;
}

function hintCookie(maxAge) {
  return `${HINT}=1; Path=/; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function readSession(request, env) {
  const token = cookieValue(request);
  if (!token || !env.DB) return null;
  const hash = await sha256Hex(token);
  const row = await env.DB.prepare(
    "SELECT s.user_sub, s.user_email, s.expires_at, u.name, u.picture, e.plan, e.status, e.current_period_end FROM shipsite_sessions s LEFT JOIN shipsite_users u ON u.user_sub = s.user_sub LEFT JOIN shipsite_entitlements e ON e.user_sub = s.user_sub WHERE s.token_hash = ?",
  ).bind(hash).first();
  if (!row) return null;
  if (!(Date.parse(row.expires_at) > Date.now())) return null;
  const active = row.status === "active" && (!row.current_period_end || Date.parse(row.current_period_end) > Date.now());
  const plan = active && row.plan ? row.plan : "free";
  return {
    userSub: row.user_sub,
    email: row.user_email || "",
    name: row.name || "",
    picture: row.picture || "",
    plan,
    subscription: active && plan !== "free" && plan !== "week-pass",
    limits: planLimits(plan),
  };
}

function wantsHtml(request) {
  if (request.headers.get("x-requested-with") === "fetch") return false;
  const accept = request.headers.get("accept") || "";
  return request.headers.get("sec-fetch-mode") === "navigate" || accept.includes("text/html");
}

function meBody(session) {
  return {
    signedIn: true,
    user: {
      email: session.email,
      name: session.name || null,
      picture: session.picture && session.picture.startsWith("https://") ? session.picture : null,
    },
    plan: session.plan,
    subscription: session.subscription,
  };
}

async function signOut(request, env) {
  const token = cookieValue(request);
  if (token && env.DB) {
    const hash = await sha256Hex(token);
    await env.DB.prepare("DELETE FROM shipsite_sessions WHERE token_hash = ?").bind(hash).run();
  }
  const clearSession = sessionCookie("", 0);
  const clearHint = hintCookie(0);
  if (wantsHtml(request)) {
    const headers = new Headers({ Location: "/", "cache-control": "no-store" });
    headers.append("set-cookie", clearSession);
    headers.append("set-cookie", clearHint);
    return new Response(null, { status: 303, headers });
  }
  const headers = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  headers.append("set-cookie", clearSession);
  headers.append("set-cookie", clearHint);
  return new Response(JSON.stringify({ ok: true, signedIn: false }), { status: 200, headers });
}

export async function handleAuth(request, env, url) {
  const path = url.pathname;
  if (path === "/api/auth/me" && request.method === "GET") {
    const session = await readSession(request, env);
    if (!session) return json({ signedIn: false }, 401);
    return json(meBody(session));
  }
  if ((path === "/api/auth/logout" || path === "/api/auth/sign-out") && (request.method === "POST" || request.method === "GET")) {
    return signOut(request, env);
  }
  return null;
}
