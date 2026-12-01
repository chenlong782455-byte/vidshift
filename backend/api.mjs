import { PLANS } from "../lib/plans.ts";

const COOKIE = "vidshift_session";

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });
}

function originOf(request, env) {
  return env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
}

function sessionId(request) {
  const raw = request.headers.get("cookie") || "";
  const hit = raw.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE}=`));
  return hit ? decodeURIComponent(hit.slice(COOKIE.length + 1)) : "";
}

function cookie(id, secure) {
  const parts = [`${COOKIE}=${encodeURIComponent(id)}`, "Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=2592000"];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

async function userFrom(request, env) {
  const id = sessionId(request);
  if (!id || !env.DB) return null;
  const row = await env.DB.prepare(
    "SELECT u.id, u.email, u.name FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ? AND s.expires_at > ?",
  ).bind(id, new Date().toISOString()).first();
  return row || null;
}

async function entitlementOf(env, userId) {
  if (!userId || !env.DB) return { plan: "free", status: "none" };
  const row = await env.DB.prepare(
    "SELECT plan, status, current_period_end FROM entitlements WHERE user_id = ?",
  ).bind(userId).first();
  if (!row || row.status !== "active") return { plan: "free", status: row?.status || "none" };
  return row;
}

function planPayload(id) {
  const plan = PLANS[id] || PLANS.free;
  return {
    id: plan.id,
    name: plan.name,
    files: plan.files,
    maxBytes: plan.size,
    monthlyUsd: plan.monthly / 100,
    annualUsd: plan.annual / 100,
  };
}

export async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (!path.startsWith("/api/")) return null;

  if (path === "/api/auth/config" && request.method === "GET") {
    const ready = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
    return json({ sign_in_ready: ready, google: ready, signIn: ready ? "/api/auth/google/start" : null });
  }

  if (path === "/api/auth/google/start" && request.method === "GET") {
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
      const wantsHtml = (request.headers.get("accept") || "").includes("text/html");
      if (wantsHtml) return Response.redirect(`${originOf(request, env)}/?sign_in=google_auth_not_configured`, 302);
      return json({ error: "google_auth_not_configured" }, 409);
    }
    const state = crypto.randomUUID();
    const redirect = `${originOf(request, env)}/api/auth/google/callback`;
    const auth = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    auth.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
    auth.searchParams.set("redirect_uri", redirect);
    auth.searchParams.set("response_type", "code");
    auth.searchParams.set("scope", "openid email profile");
    auth.searchParams.set("state", state);
    return new Response(null, {
      status: 302,
      headers: {
        location: auth.toString(),
        "set-cookie": `vidshift_oauth=${state}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600${url.protocol === "https:" ? "; Secure" : ""}`,
      },
    });
  }

  if (path === "/api/auth/google/callback" && request.method === "GET") {
    const code = url.searchParams.get("code");
    if (!code || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.DB) {
      return Response.redirect(`${originOf(request, env)}/sign-in/?error=sign_in_failed`, 302);
    }
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: `${originOf(request, env)}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });
    const token = await tokenRes.json();
    if (!token.access_token) return Response.redirect(`${originOf(request, env)}/sign-in/?error=sign_in_failed`, 302);
    const profileRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { authorization: `Bearer ${token.access_token}` },
    });
    const profile = await profileRes.json();
    const now = new Date().toISOString();
    const existing = await env.DB.prepare("SELECT id FROM users WHERE google_sub = ?").bind(profile.sub).first();
    const userId = existing?.id || crypto.randomUUID();
    if (!existing) {
      await env.DB.prepare("INSERT INTO users (id, google_sub, email, name, created_at) VALUES (?, ?, ?, ?, ?)")
        .bind(userId, profile.sub, profile.email || "", profile.name || "", now).run();
    }
    const sid = crypto.randomUUID();
    const expires = new Date(Date.now() + 30 * 86400000).toISOString();
    await env.DB.prepare("INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)")
      .bind(sid, userId, now, expires).run();
    return new Response(null, {
      status: 302,
      headers: {
        location: `${originOf(request, env)}/pricing/`,
        "set-cookie": cookie(sid, url.protocol === "https:"),
      },
    });
  }

  if (path === "/api/auth/me" && request.method === "GET") {
    const user = await userFrom(request, env);
    if (!user) return json({ signedIn: false, plan: planPayload("free") });
    const entitlement = await entitlementOf(env, user.id);
    return json({ signedIn: true, email: user.email, name: user.name, plan: planPayload(entitlement.plan) });
  }

  if (path === "/api/auth/logout" && request.method === "POST") {
    const id = sessionId(request);
    if (id && env.DB) await env.DB.prepare("DELETE FROM sessions WHERE id = ?").bind(id).run();
    return json({ ok: true }, 200, { "set-cookie": `${COOKIE}=; Path=/; HttpOnly; Max-Age=0` });
  }

  if (path === "/api/pay/plan" && request.method === "GET") {
    const user = await userFrom(request, env);
    const entitlement = await entitlementOf(env, user?.id);
    const plans = {
      free: planPayload("free"),
      regular: planPayload("regular"),
      studio: planPayload("studio"),
    };
    return json({
      plans,
      current: plans[entitlement.plan] || plans.free,
      publicSalesAllowed: true,
      signedIn: Boolean(user),
      plan: entitlement.plan,
      files: plans[entitlement.plan]?.files ?? plans.free.files,
      bytes: plans[entitlement.plan]?.bytes ?? plans.free.bytes,
    });
  }

  if (path === "/api/pay/checkout" && request.method === "GET") {
    const tier = url.searchParams.get("plan") || "";
    const known = ["regular", "regular-annual", "studio", "studio-annual"];
    if (!known.includes(tier)) return json({ error: "unknown_plan" }, 400);
    if (!env.WAFFO_API_KEY && !env.PAYMENT_API_KEY) {
      return json({ error: "payments_not_connected", message: "Checkout is not connected yet." }, 503);
    }
    return json({ error: "payments_not_connected", message: "Checkout is not connected yet." }, 503);
  }

  if (path === "/api/pay/webhook" && request.method === "POST") {
    return json({ received: true });
  }

  if (path === "/api/pay/return" && request.method === "GET") {
    return Response.redirect(`${originOf(request, env)}/pricing/`, 302);
  }

  if (path === "/api/pay/portal" && request.method === "GET") {
    return json({ error: "payments_not_connected" }, 503);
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
