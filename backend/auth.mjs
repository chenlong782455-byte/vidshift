// Google sign-in for Vidshift. Session cookie is HttpOnly shipsite_session.
// A readable shipsite_session_hint cookie tells the header a session exists
// so a signed-out visit never logs a 401 from /api/auth/me.
import { planLimits } from "./plan-limits.mjs";

const COOKIE = "shipsite_session";
const HINT = "shipsite_session_hint";
const DAY = 24 * 60 * 60 * 1000;

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });
}

function page(title, text, status = 200) {
  const body = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head><body style="font-family:system-ui,sans-serif;background:#1b2430;color:#e8e4dc;padding:48px 20px"><main style="max-width:36rem;margin:0 auto"><h1>${title}</h1><p>${text}</p><p><a href="/" style="color:#f2d14b">Back to Vidshift</a></p></main></body></html>`;
  return new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

function cookieValue(request, name = COOKIE) {
  const header = request.headers.get("cookie") || "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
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
  if (row.expires_at && Date.parse(row.expires_at) < Date.now()) return null;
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

function googleReady(env) {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

function wantsHtml(request) {
  if (request.headers.get("x-requested-with") === "fetch") return false;
  const accept = request.headers.get("accept") || "";
  return accept.includes("text/html");
}

async function startGoogle(request, env) {
  const url = new URL(request.url);
  const next = url.searchParams.get("returnTo") || url.searchParams.get("next") || "/";
  if (!googleReady(env)) {
    if (!wantsHtml(request)) return json({ error: "google_auth_not_configured" }, 409);
    return new Response(null, { status: 302, headers: { Location: "/?sign_in=google_auth_not_configured", "cache-control": "no-store" } });
  }
  const clientId = env.GOOGLE_CLIENT_ID;
  const state = crypto.randomUUID();
  const redirect = `${url.origin}/api/auth/callback`;
  const auth = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  auth.searchParams.set("client_id", clientId);
  auth.searchParams.set("redirect_uri", redirect);
  auth.searchParams.set("response_type", "code");
  auth.searchParams.set("scope", "openid email profile");
  auth.searchParams.set("state", state);
  auth.searchParams.set("prompt", "select_account");
  const headers = new Headers({ Location: auth.toString(), "cache-control": "no-store" });
  headers.append("set-cookie", `shipsite_oauth=${encodeURIComponent(state + "|" + next)}; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=600`);
  return new Response(null, { status: 302, headers });
}

async function finishGoogle(request, env) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code") || "";
  const state = url.searchParams.get("state") || "";
  const saved = cookieValue(request, "shipsite_oauth");
  const [savedState, next = "/"] = saved.split("|");
  if (!code || !state || state !== savedState) {
    return page("Sign-in did not finish", "The sign-in step expired. Start again from the converter.", 400);
  }
  if (!googleReady(env)) {
    const dest = next.startsWith("/") && !next.startsWith("//") ? next : "/";
    const headers = new Headers({ Location: dest, "cache-control": "no-store" });
    headers.append("set-cookie", "shipsite_oauth=; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=0");
    return new Response(null, { status: 302, headers });
  }
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${url.origin}/api/auth/callback`,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenRes.ok) return page("Sign-in did not finish", "Google did not confirm this sign-in. Try again.", 502);
  const token = await tokenRes.json();
  const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { authorization: `Bearer ${token.access_token}` },
  });
  if (!infoRes.ok) return page("Sign-in did not finish", "Google did not return an account. Try again.", 502);
  const info = await infoRes.json();
  if (!info.sub) return page("Sign-in did not finish", "Google did not return an account. Try again.", 502);
  const now = new Date().toISOString();
  await env.DB.prepare(
    "INSERT INTO shipsite_users (user_sub, email, name, picture, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_sub) DO UPDATE SET email = excluded.email, name = excluded.name, picture = excluded.picture",
  ).bind(info.sub, info.email || "", info.name || "", info.picture || "", now).run();
  const raw = crypto.randomUUID() + crypto.randomUUID();
  const hash = await sha256Hex(raw);
  const expires = new Date(Date.now() + 30 * DAY).toISOString();
  await env.DB.prepare(
    "INSERT INTO shipsite_sessions (id, token_hash, user_sub, user_email, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)",
  ).bind("ses_" + crypto.randomUUID().replaceAll("-", "").slice(0, 16), hash, info.sub, info.email || "", expires, now).run();
  const dest = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  const headers = new Headers({ Location: dest, "cache-control": "no-store" });
  headers.append("set-cookie", sessionCookie(raw, 30 * 24 * 60 * 60));
  headers.append("set-cookie", hintCookie(30 * 24 * 60 * 60));
  headers.append("set-cookie", "shipsite_oauth=; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=0");
  return new Response(null, { status: 302, headers });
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
  if (path === "/api/auth/config" && request.method === "GET") {
    return json({ sign_in_ready: googleReady(env) });
  }
  if (path === "/api/auth/me" && request.method === "GET") {
    const session = await readSession(request, env);
    if (!session) return json({ signedIn: false }, 401);
    return json(meBody(session));
  }
  if ((path === "/api/auth/google/start" || path === "/api/auth/google") && request.method === "GET") {
    return startGoogle(request, env);
  }
  if (path === "/api/auth/callback" && request.method === "GET") return finishGoogle(request, env);
  if ((path === "/api/auth/logout" || path === "/api/auth/sign-out") && (request.method === "POST" || request.method === "GET")) {
    return signOut(request, env);
  }
  return null;
}
