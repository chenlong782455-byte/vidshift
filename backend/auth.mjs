// Google sign-in for Vidshift (owner request, 2026-12: a visitor signs in to
// their own Google account before a converted MP4 downloads; conversion
// itself never needs an account). Implements backend-contract.md's auth
// routes on the site's own Worker:
//   GET  /api/auth/config            -> { auth_methods, connected, sign_in_ready }
//   GET  /api/auth/google/start      -> PKCE + state cookie, 302 to Google
//   GET  /api/auth/google/callback   -> code exchange, id_token verify, session
//   GET  /api/auth/me                -> { signedIn, email?, plan }
//   POST /api/auth/logout            -> { ok: true }
// Missing GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET only closes the operations
// that need them: the site answers sign_in_ready: false and the pages show
// "Google sign-in is not connected yet." Free conversion, the contact form
// and stored-entitlement queries are untouched.
import { createRemoteJWKSet, jwtVerify } from "jose";

const GOOGLE_AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";
const GOOGLE_JWKS = "https://www.googleapis.com/oauth2/v3/certs";
const ISSUERS = ["https://accounts.google.com"];
const SCOPE = "openid email profile";
const STATE_COOKIE = "vs_oauth_state";
const SESSION_COOKIE = "vs_session";
const STATE_TTL_MS = 10 * 60_000;
const SESSION_TTL_S = 60 * 60 * 24 * 30;
const MAX_PENDING_STATES = 500;

let jwks;
function googleJwks() {
  if (!jwks) jwks = createRemoteJWKSet(new URL(GOOGLE_JWKS));
  return jwks;
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function redirectWith(location, status = 303, setCookies = []) {
  const headers = new Headers({ Location: location, "cache-control": "no-store" });
  for (const value of setCookies) headers.append("set-cookie", value);
  return new Response(null, { status, headers });
}

// Every cookie is HttpOnly + Secure + SameSite=Lax: the session token never
// reaches page script and OAuth state cannot be read cross-site.
function cookie(name, value, maxAge) {
  return `${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}

function requestCookies(request) {
  const header = request.headers.get("cookie") ?? "";
  const out = {};
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

function safeNext(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return null;
  if (value.length > 512) return null;
  return value;
}

const randomHex = (bytes) =>
  [...crypto.getRandomValues(new Uint8Array(bytes))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

function base64url(bytes) {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

async function pkcePair() {
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return { verifier, challenge: base64url(new Uint8Array(digest)) };
}

// State arrives twice: in the callback query and in the browser-bound cookie.
// A different visitor must not be able to finish someone else's flow, so the
// comparison is constant-time.
function sameValue(a, b) {
  const left = new TextEncoder().encode(String(a ?? ""));
  const right = new TextEncoder().encode(String(b ?? ""));
  let diff = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i += 1) diff |= (left[i] ?? 0) ^ (right[i] ?? 0);
  return diff === 0;
}

const googleConfigured = (env) => Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

async function sessionResponse(env, request) {
  const headers = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
  const signedOut = () => new Response(JSON.stringify({ signedIn: false }), { status: 200, headers });
  const token = requestCookies(request)[SESSION_COOKIE];
  if (!token) return signedOut();
  try {
    const row = await env.DB
      .prepare("SELECT s.expires_at, u.email, u.name FROM auth_sessions s JOIN auth_users u ON u.sub = s.user_sub WHERE s.token = ?")
      .bind(token)
      .first();
    if (!row) return signedOut();
    if (new Date(String(row.expires_at)).getTime() < Date.now()) {
      await env.DB.prepare("DELETE FROM auth_sessions WHERE token = ?").bind(token).run();
      return signedOut();
    }
    return new Response(
      JSON.stringify({ signedIn: true, email: row.email ?? null, name: row.name ?? null, plan: "free" }),
      { status: 200, headers },
    );
  } catch {
    return signedOut();
  }
}

export async function handleAuthApi(request, env, url) {
  const path = url.pathname;
  const method = request.method.toUpperCase();

  if (path === "/api/auth/config" && method === "GET") {
    const connected = googleConfigured(env);
    return json({ auth_methods: ["google"], connected, sign_in_ready: connected });
  }

  if (path === "/api/auth/me" && method === "GET") return sessionResponse(env, request);

  if (path === "/api/auth/logout" && method === "POST") {
    const token = requestCookies(request)[SESSION_COOKIE];
    if (token) {
      try {
        await env.DB.prepare("DELETE FROM auth_sessions WHERE token = ?").bind(token).run();
      } catch { /* the cookie is cleared either way */ }
    }
    const headers = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
    headers.append("set-cookie", cookie(SESSION_COOKIE, "", 0));
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers });
  }

  if (path === "/api/auth/google/start" && method === "GET") {
    // No owner credentials yet: the honest state, not an error page. The
    // sign-in page reads ?signin= and tells the visitor what happened.
    if (!googleConfigured(env)) return redirectWith("/sign-in/?signin=unavailable");
    const next = safeNext(url.searchParams.get("next") ?? "/#converter");
    if (!next) return json({ error: "invalid_next" }, 400);
    try {
      await env.DB.prepare("DELETE FROM auth_states WHERE created_at < ?").bind(Date.now() - STATE_TTL_MS).run();
      const pending = await env.DB.prepare("SELECT COUNT(*) AS n FROM auth_states").first();
      if ((pending?.n ?? 0) > MAX_PENDING_STATES) return json({ error: "rate_limited" }, 429);
      const state = randomHex(16);
      const nonce = randomHex(16);
      const { verifier, challenge } = await pkcePair();
      const stored = await env.DB
        .prepare("INSERT INTO auth_states (state, code_verifier, nonce, next_path, created_at) VALUES (?, ?, ?, ?, ?)")
        .bind(state, verifier, nonce, next, Date.now())
        .run();
      if (!stored.success) throw new Error("store_failed");
      const authorize = new URL(GOOGLE_AUTH);
      authorize.searchParams.set("response_type", "code");
      authorize.searchParams.set("client_id", String(env.GOOGLE_CLIENT_ID));
      authorize.searchParams.set("redirect_uri", `${url.origin}/api/auth/google/callback`);
      authorize.searchParams.set("scope", SCOPE);
      authorize.searchParams.set("state", state);
      authorize.searchParams.set("code_challenge", challenge);
      authorize.searchParams.set("code_challenge_method", "S256");
      authorize.searchParams.set("nonce", nonce);
      return redirectWith(authorize.toString(), 302, [cookie(STATE_COOKIE, state, 600)]);
    } catch {
      return redirectWith("/sign-in/?signin=error");
    }
  }

  if (path === "/api/auth/google/callback" && method === "GET") {
    if (url.searchParams.get("error")) return redirectWith("/sign-in/?signin=error");
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    const cookieState = requestCookies(request)[STATE_COOKIE];
    if (!code || !state || !sameValue(state, cookieState)) return redirectWith("/sign-in/?signin=expired");
    try {
      // Consume the state exactly once, before anything else, so a replayed
      // callback cannot mint a second session.
      const row = await env.DB
        .prepare("DELETE FROM auth_states WHERE state = ? RETURNING code_verifier, nonce, next_path, created_at")
        .bind(state)
        .first();
      if (!row || Date.now() - Number(row.created_at) > STATE_TTL_MS) return redirectWith("/sign-in/?signin=expired");
      const next = safeNext(String(row.next_path ?? "/")) ?? "/";
      const tokenBody = new URLSearchParams({
        code,
        client_id: String(env.GOOGLE_CLIENT_ID),
        client_secret: String(env.GOOGLE_CLIENT_SECRET),
        code_verifier: String(row.code_verifier),
        grant_type: "authorization_code",
        redirect_uri: `${url.origin}/api/auth/google/callback`,
      });
      const tokenResponse = await fetch(GOOGLE_TOKEN, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: tokenBody.toString(),
      });
      if (!tokenResponse.ok) return redirectWith("/sign-in/?signin=error");
      const tokens = await tokenResponse.json();
      const idToken = typeof tokens?.id_token === "string" ? tokens.id_token : null;
      if (!idToken) return redirectWith("/sign-in/?signin=error");
      const verified = await jwtVerify(idToken, googleJwks(), {
        issuer: ISSUERS,
        audience: String(env.GOOGLE_CLIENT_ID),
        nonce: String(row.nonce),
      });
      const payload = verified.payload;
      const sub = typeof payload.sub === "string" ? payload.sub : null;
      if (!sub) return redirectWith("/sign-in/?signin=error");
      const email = typeof payload.email === "string" ? payload.email : null;
      const name = typeof payload.name === "string" ? payload.name : null;
      const picture = typeof payload.picture === "string" ? payload.picture : null;
      const now = new Date().toISOString();
      await env.DB
        .prepare(
          "INSERT INTO auth_users (sub, email, name, picture, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?) " +
          "ON CONFLICT(sub) DO UPDATE SET email = excluded.email, name = excluded.name, picture = excluded.picture, last_seen_at = excluded.last_seen_at",
        )
        .bind(sub, email, name, picture, now, now)
        .run();
      const sessionToken = randomHex(32);
      const expiresAt = new Date(Date.now() + SESSION_TTL_S * 1000).toISOString();
      await env.DB
        .prepare("INSERT INTO auth_sessions (token, user_sub, created_at, expires_at) VALUES (?, ?, ?, ?)")
        .bind(sessionToken, sub, now, expiresAt)
        .run();
      return redirectWith(next, 303, [
        cookie(SESSION_COOKIE, sessionToken, SESSION_TTL_S),
        cookie(STATE_COOKIE, "", 0),
      ]);
    } catch {
      return redirectWith("/sign-in/?signin=error");
    }
  }

  return json({ error: "not_found" }, 404);
}
