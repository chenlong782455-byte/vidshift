// Stripe checkout, webhook, plan and portal for Vidshift.
// Tiers match the pricing contract: plus 549/month, plus-annual 4608/year,
// pro 999/month, pro-annual 7999/year, week-pass 249 once. No intro price.
// SHIPSITE_PROJECT_ID is a Worker var; never a literal fallback.
// Old buyers of regular / studio keep those plan names in entitlements.

const TIERS = {
  plus: { id: "plus", name: "Plus", amountCents: 549, interval: "month", plan: "plus", mode: "subscription" },
  "plus-annual": { id: "plus-annual", name: "Plus yearly", amountCents: 4608, interval: "year", plan: "plus", mode: "subscription" },
  pro: { id: "pro", name: "Pro", amountCents: 999, interval: "month", plan: "pro", mode: "subscription" },
  "pro-annual": { id: "pro-annual", name: "Pro yearly", amountCents: 7999, interval: "year", plan: "pro", mode: "subscription" },
  "week-pass": { id: "week-pass", name: "7-Day Pass", amountCents: 249, interval: null, plan: "week-pass", mode: "payment" },
};

const LIMITS = {
  free: { files: 1, size: 512 * 1024 * 1024, conversions: 1 },
  plus: { files: 10, size: 2 * 1024 * 1024 * 1024, conversions: 30 },
  pro: { files: 10, size: 4 * 1024 * 1024 * 1024, conversions: 80 },
  "week-pass": { files: 10, size: 2 * 1024 * 1024 * 1024, conversions: 10 },
};

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });
}

function page(title, body, status = 200) {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} — Vidshift</title><style>body{margin:0;font:16px/1.5 Georgia,serif;background:#1b2430;color:#f3efe6}main{max-width:36rem;margin:0 auto;padding:3rem 1.25rem}a{color:#f2d14b}</style></head><body><main><h1>${title}</h1><p>${body}</p><p><a href="/">Back to the converter</a> · <a href="/pricing/">Pricing</a></p></main></body></html>`;
  return new Response(html, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

function stripeKey(env) {
  const live = env.SHIPSITE_ENVIRONMENT === "production";
  const key = live ? env.PAYMENT_SECRET_KEY : env.PAYMENT_TEST_SECRET_KEY || env.PAYMENT_SECRET_KEY;
  return { key, live, mode: key && String(key).startsWith("sk_live_") ? "live" : key && String(key).startsWith("rk_live_") ? "live" : "test" };
}

function projectId(env) {
  const id = env.SHIPSITE_PROJECT_ID;
  if (!id) throw new Error("project_missing");
  return id;
}

async function stripe(env, method, path, body) {
  const { key } = stripeKey(env);
  if (!key) return { status: 503, json: { error: "api_key_missing" } };
  const headers = { authorization: `Bearer ${key}` };
  let payload;
  if (body && method !== "GET") {
    headers["content-type"] = "application/x-www-form-urlencoded";
    payload = new URLSearchParams(body).toString();
  }
  const res = await fetch(`https://api.stripe.com/v1${path}`, { method, headers, body: payload });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, json: data };
}

function form(obj, prefix = "") {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}[${k}]` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) Object.assign(out, form(v, key));
    else if (v !== undefined && v !== null) out[key] = String(v);
  }
  return out;
}

async function findPrice(env, tier) {
  const project = projectId(env);
  if (tier.price) return tier.price;
  const search = await stripe(env, "GET", `/prices/search?query=${encodeURIComponent(`metadata['shipsite_project_id']:'${project}' AND metadata['shipsite_tier_id']:'${tier.id}' AND active:'true'`)}&limit=5`);
  const hit = search.json?.data?.find((p) => p.unit_amount === tier.amountCents && p.recurring?.interval === tier.interval && p.active);
  if (hit) return hit.id;
  const product = await stripe(env, "POST", "/products", form({
    name: `Vidshift ${tier.name}`,
    "metadata[shipsite_project_id]": project,
    "metadata[shipsite_tier_id]": tier.id,
  }));
  if (!product.json?.id) throw new Error(product.json?.error?.message || "product_failed");
  const price = await stripe(env, "POST", "/prices", form({
    product: product.json.id,
    unit_amount: tier.amountCents,
    currency: "usd",
    "recurring[interval]": tier.interval,
    "metadata[shipsite_project_id]": project,
    "metadata[shipsite_tier_id]": tier.id,
  }));
  if (!price.json?.id) throw new Error(price.json?.error?.message || "price_failed");
  return price.json.id;
}

function originOf(request, env) {
  const configured = env.NEXT_PUBLIC_SITE_URL;
  if (configured) return String(configured).replace(/\/$/, "");
  return new URL(request.url).origin;
}

export async function handlePay(request, env, url) {
  const path = url.pathname;
  if (path === "/api/pay/status" && request.method === "GET") {
    const { key, mode } = stripeKey(env);
    return json({ keysBound: Boolean(key), mode, project: env.SHIPSITE_PROJECT_ID || null, products: Object.keys(TIERS) });
  }
  if (path === "/api/pay/plan" && request.method === "GET") {
    return planResponse(request, env);
  }
  if (path === "/api/pay/checkout" && request.method === "GET") {
    return checkout(request, env, url);
  }
  if (path === "/api/pay/return" && request.method === "GET") {
    return payReturn(request, env, url);
  }
  if (path === "/api/pay/webhook" && request.method === "POST") {
    return webhook(request, env);
  }
  if (path === "/api/pay/portal" && request.method === "GET") {
    return portal(request, env, url);
  }
  return null;
}

async function checkout(request, env, url) {
  const tierId = url.searchParams.get("plan");
  const tier = TIERS[tierId];
  if (!tier) return page("Unknown plan", "That plan is not for sale. Pick Regular or Studio on the pricing page.", 400);
  const { key } = stripeKey(env);
  if (!key) return page("Payments are not connected", "Checkout is not available yet. The free converter still works.", 503);
  try {
    const price = await findPrice(env, tier);
    const origin = originOf(request, env);
    const session = await stripe(env, "POST", "/checkout/sessions", form({
      mode: "subscription",
      "line_items[0][price]": price,
      "line_items[0][quantity]": "1",
      success_url: `${origin}/api/pay/return?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/pricing/`,
      client_reference_id: tier.id,
      "metadata[shipsite_project_id]": projectId(env),
      "metadata[shipsite_tier_id]": tier.id,
      "subscription_data[metadata][shipsite_project_id]": projectId(env),
      "subscription_data[metadata][shipsite_tier_id]": tier.id,
      allow_promotion_codes: "false",
    }));
    const hosted = session.json?.url;
    if (!hosted) return page("Checkout could not start", session.json?.error?.message || "Stripe did not return a checkout page. Try again from pricing.", 502);
    return Response.redirect(hosted, 303);
  } catch (err) {
    return page("Checkout could not start", String(err?.message || err), 502);
  }
}

async function payReturn(request, env, url) {
  const sessionId = url.searchParams.get("session_id");
  if (!sessionId) return page("Payment", "No checkout session came back. If you were charged, the plan will appear once Stripe confirms it.", 400);
  const session = await stripe(env, "GET", `/checkout/sessions/${encodeURIComponent(sessionId)}`);
  if (!session.json?.id) return page("Payment", "That checkout session could not be read. If you were charged, the plan will appear once Stripe confirms it.", 502);
  const tierId = session.json.metadata?.shipsite_tier_id || session.json.client_reference_id;
  const tier = TIERS[tierId];
  if (session.json.payment_status === "paid" || session.json.status === "complete") {
    await grantFromSession(env, session.json, tier);
    const name = tier ? tier.name : "your plan";
    return page("You're on " + name, `${name} is active on this browser. Batch conversion uses the allowance on the pricing page. <a href="/#converter">Convert a video</a>.`);
  }
  return page("Payment not finished", "Stripe has not confirmed this checkout yet. You can return to pricing and try again.");
}

async function grantFromSession(env, session, tier) {
  if (!env.DB || !tier) return;
  const userId = session.client_reference_id && session.client_reference_id.startsWith("usr_") ? session.client_reference_id : `cus_${session.customer || session.id}`;
  const now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO entitlements (user_id, plan, status, provider_customer_id, provider_subscription_id, updated_at)
     VALUES (?, ?, 'active', ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET plan=excluded.plan, status='active', provider_customer_id=excluded.provider_customer_id, provider_subscription_id=excluded.provider_subscription_id, updated_at=excluded.updated_at`
  ).bind(userId, tier.plan, session.customer || null, session.subscription || null, now).run();
  await env.DB.prepare(
    `INSERT OR IGNORE INTO billing_events (id, type, plan, amount_usd, user_id, created_at) VALUES (?, 'purchase', ?, ?, ?, ?)`
  ).bind(session.id, tier.plan, tier.amountCents / 100, userId, now).run();
}

async function planResponse(request, env) {
  const cookie = request.headers.get("cookie") || "";
  const session = /(?:^|; )shipsite_session=([^;]+)/.exec(cookie)?.[1];
  let plan = "free";
  let status = "none";
  if (session && env.DB) {
    const row = await env.DB.prepare(
      `SELECT e.plan, e.status FROM sessions s JOIN entitlements e ON e.user_id = s.user_id WHERE s.id = ? AND s.expires_at > ?`
    ).bind(session, new Date().toISOString()).first();
    if (row?.plan) {
      plan = row.plan;
      status = row.status || "active";
    }
  }
  const limits = LIMITS[plan] || LIMITS.free;
  const plans = {};
  for (const [id, tier] of Object.entries(TIERS)) {
    const base = LIMITS[tier.plan];
    plans[id] = { id, name: tier.name, amount_cents: tier.amountCents, interval: tier.interval, files: base.files, max_bytes: base.size };
  }
  plans.free = { id: "free", name: "Free", amount_cents: 0, interval: null, files: LIMITS.free.files, max_bytes: LIMITS.free.size };
  return json({ plan, status, files: limits.files, max_bytes: limits.size, plans });
}

async function portal(request, env) {
  const { key } = stripeKey(env);
  if (!key) return page("Billing is not connected", "There is no billing account to open yet.", 503);
  const cookie = request.headers.get("cookie") || "";
  const session = /(?:^|; )shipsite_session=([^;]+)/.exec(cookie)?.[1];
  if (!session || !env.DB) return page("Sign in to manage billing", "Open the converter, sign in, then come back to manage the plan.", 401);
  const row = await env.DB.prepare(
    `SELECT e.provider_customer_id FROM sessions s JOIN entitlements e ON e.user_id = s.user_id WHERE s.id = ?`
  ).bind(session).first();
  if (!row?.provider_customer_id) return page("No paid plan yet", "This account has no subscription to manage. <a href=\"/pricing/\">See the plans</a>.", 404);
  const origin = originOf(request, env);
  const created = await stripe(env, "POST", "/billing_portal/sessions", form({
    customer: row.provider_customer_id,
    return_url: `${origin}/pricing/`,
  }));
  if (!created.json?.url) return page("Billing portal unavailable", created.json?.error?.message || "Stripe did not open a portal.", 502);
  return Response.redirect(created.json.url, 303);
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}

async function hmacHex(secret, payload) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function webhook(request, env) {
  const { key, live } = stripeKey(env);
  const secret = live ? env.PAYMENT_WEBHOOK_SECRET : env.PAYMENT_TEST_WEBHOOK_SECRET || env.PAYMENT_WEBHOOK_SECRET;
  if (!key || !secret) return json({ error: "api_key_missing" }, 503);
  const raw = await request.text();
  const header = request.headers.get("stripe-signature") || "";
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=")));
  const signed = `${parts.t}.${raw}`;
  const expect = await hmacHex(secret, signed);
  const given = parts.v1 || "";
  if (!parts.t || !timingSafeEqual(expect, given)) return json({ error: "bad_signature" }, 400);
  let event;
  try { event = JSON.parse(raw); } catch { return json({ error: "bad_json" }, 400); }
  const type = event.type || "";
  const obj = event.data?.object || {};
  const tierId = obj.metadata?.shipsite_tier_id || obj.subscription_details?.metadata?.shipsite_tier_id;
  const tier = TIERS[tierId] || null;
  const amount = typeof obj.amount_total === "number" ? obj.amount_total / 100 : tier ? tier.amountCents / 100 : null;
  if (env.DB && (type === "checkout.session.completed" || type === "invoice.paid" || type.startsWith("customer.subscription.") || type === "charge.refunded")) {
    const now = new Date().toISOString();
    const kind = type === "charge.refunded" ? "refund" : type.includes("subscription") && obj.status === "canceled" ? "cancel" : "purchase";
    await env.DB.prepare(
      `INSERT OR IGNORE INTO billing_events (id, type, plan, amount_usd, user_id, created_at) VALUES (?, ?, ?, ?, ?, ?)`
    ).bind(event.id, kind, tier?.plan || null, kind === "refund" ? -(amount || 0) : amount, obj.customer || null, now).run();
    if (tier && (type === "checkout.session.completed" || type === "invoice.paid")) {
      await grantFromSession(env, obj, tier);
    }
    if (type === "customer.subscription.deleted" || (type === "customer.subscription.updated" && obj.status === "canceled")) {
      await env.DB.prepare(`UPDATE entitlements SET status = 'canceled', updated_at = ? WHERE provider_subscription_id = ?`).bind(now, obj.id).run();
    }
  }
  return json({ received: true });
}
