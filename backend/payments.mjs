// Payments for Vidshift. The Worker picks test or live keys by SHIPSITE_ENVIRONMENT,
// never by which keys it finds. Price ids are read from Stripe by the
// shipsite_tier_id metadata this site's products carry (SHIPSITE_PROJECT_ID).
import { PAID_TIERS, PLAN_LIMITS, TIER_INTERVAL, TIER_PRICE_CENTS, planLimits } from "./plan-limits.mjs";
import { readSession } from "./auth.mjs";

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });
}

function html(body, status = 200) {
  return new Response(body, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}

function originOf(request) {
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}

function modeOf(env) {
  return env.SHIPSITE_ENVIRONMENT === "production" ? "live" : "test";
}

function stripeKey(env) {
  return modeOf(env) === "live" ? env.PAYMENT_SECRET_KEY : (env.PAYMENT_TEST_SECRET_KEY || env.PAYMENT_SECRET_KEY);
}

function projectId(env) {
  return env.SHIPSITE_PROJECT_ID || "";
}

async function stripe(env, path, { method = "GET", form, body } = {}) {
  const key = stripeKey(env);
  if (!key) return { status: 0, data: null, missing: true };
  const headers = { authorization: `Bearer ${key}` };
  let payload;
  if (form) {
    headers["content-type"] = "application/x-www-form-urlencoded";
    payload = new URLSearchParams(form);
  } else if (body) {
    headers["content-type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const res = await fetch(`https://api.stripe.com/v1${path}`, { method, headers, body: payload });
  const data = await res.json().catch(() => null);
  return { status: res.status, data, missing: false };
}

function formOf(fields) {
  const out = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null || value === "") continue;
    out[key] = String(value);
  }
  return out;
}

function page(title, text) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title></head><body><main><h1>${title}</h1><p>${text}</p><p><a href="/">Back to Vidshift</a></p></main></body></html>`;
}

async function findPrice(env, tier) {
  const project = projectId(env);
  if (!project) return null;
  const query = `metadata['shipsite_project_id']:'${project}' AND metadata['shipsite_tier_id']:'${tier}' AND active:'true'`;
  const found = await stripe(env, `/prices/search?query=${encodeURIComponent(query)}&limit=1`);
  if (found.missing || !found.data?.data?.length) return null;
  return found.data.data[0];
}

async function recordEvent(env, name, props) {
  if (!env.DB) return;
  const id = "evt_" + crypto.randomUUID().replaceAll("-", "").slice(0, 16);
  try {
    await env.DB.prepare(
      "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)",
    ).bind(id, name, "/api/pay/", JSON.stringify(props), new Date().toISOString(), "").run();
  } catch { /* events table may be mid-migration */ }
}

async function grant(env, userSub, tier, customerId, subscriptionId) {
  if (!env.DB || !userSub || !tier) return;
  const now = new Date();
  const end = new Date(now);
  const interval = TIER_INTERVAL[tier];
  if (interval === "year") end.setUTCFullYear(end.getUTCFullYear() + 1);
  else if (interval === "none") end.setUTCDate(end.getUTCDate() + 7);
  else end.setUTCMonth(end.getUTCMonth() + 1);
  await env.DB.prepare(
    `INSERT INTO shipsite_entitlements (user_sub, plan, status, current_period_end, provider_customer_id, provider_subscription_id, updated_at)
     VALUES (?, ?, 'active', ?, ?, ?, ?)
     ON CONFLICT(user_sub) DO UPDATE SET
       plan = excluded.plan,
       status = 'active',
       current_period_end = excluded.current_period_end,
       provider_customer_id = COALESCE(excluded.provider_customer_id, shipsite_entitlements.provider_customer_id),
       provider_subscription_id = COALESCE(excluded.provider_subscription_id, shipsite_entitlements.provider_subscription_id),
       updated_at = excluded.updated_at`,
  ).bind(userSub, tier, end.toISOString(), customerId || null, subscriptionId || null, now.toISOString()).run();
}

function tierFromMeta(meta) {
  const tier = meta?.shipsite_tier_id || meta?.tier;
  return PAID_TIERS.has(tier) ? tier : null;
}

export async function handlePay(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (path === "/api/pay/status" && request.method === "GET") {
    const key = stripeKey(env) || "";
    const live = key.startsWith("sk_live_") || key.startsWith("rk_live_");
    return json({
      keysBound: Boolean(key),
      mode: live ? "live" : "test",
      project: projectId(env),
      products: [...PAID_TIERS],
    });
  }
  if (path === "/api/pay/plan" && request.method === "GET") {
    const session = await readSession(request, env);
    const tier = session?.plan && session.plan !== "free" ? session.plan : "free";
    const limits = planLimits(tier);
    const paid = tier !== "free";
    const plans = {};
    for (const [id, row] of Object.entries(PLAN_LIMITS)) {
      plans[id] = {
        max_file_bytes: row.max_file_bytes,
        monthly_conversions: row.conversions_per_month,
        batch_files: row.batch_files,
      };
    }
    return json({
      plan: tier,
      paid,
      signedIn: Boolean(session),
      email: session?.email || null,
      status: session ? "active" : "none",
      subscription: Boolean(session?.subscription),
      limits,
      plans,
    });
  }
  if (path === "/api/pay/checkout" && request.method === "GET") {
    const tier = url.searchParams.get("plan") || "";
    if (!PAID_TIERS.has(tier)) {
      return html(page("That plan is not for sale", "Pick Plus, Pro or the 7-Day Pass from the pricing page."), 404);
    }
    const session = await readSession(request, env);
    if (!session) {
      const back = encodeURIComponent(url.pathname + url.search);
      return new Response(null, { status: 302, headers: { Location: `/api/auth/google/start?next=${back}` } });
    }
    const key = stripeKey(env);
    if (!key) {
      return html(page("Payments are not connected yet", "Vidshift cannot take a card until the payment keys are on this site. The free converter still works."), 503);
    }
    const price = await findPrice(env, tier);
    if (!price?.id) {
      return html(page("This plan is not ready to buy", "The price for this plan is not in the payment catalog yet. Try again shortly, or use the free converter."), 503);
    }
    const origin = originOf(request);
    const mode = TIER_INTERVAL[tier] === "none" ? "payment" : "subscription";
    const created = await stripe(env, "/checkout/sessions", {
      method: "POST",
      form: formOf({
        mode,
        "line_items[0][price]": price.id,
        "line_items[0][quantity]": "1",
        success_url: `${origin}/api/pay/return?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/pricing/`,
        client_reference_id: session.userSub,
        customer_email: session.email || undefined,
        "metadata[shipsite_project_id]": projectId(env),
        "metadata[shipsite_tier_id]": tier,
        "metadata[user_sub]": session.userSub,
        ...(mode === "subscription"
          ? {
              "subscription_data[metadata][shipsite_project_id]": projectId(env),
              "subscription_data[metadata][shipsite_tier_id]": tier,
              "subscription_data[metadata][user_sub]": session.userSub,
            }
          : {
              "payment_intent_data[metadata][shipsite_project_id]": projectId(env),
              "payment_intent_data[metadata][shipsite_tier_id]": tier,
              "payment_intent_data[metadata][user_sub]": session.userSub,
            }),
      }),
    });
    if (!created.data?.url) {
      return html(page("Checkout could not start", "The payment provider did not open a checkout page. Nothing was charged."), 502);
    }
    await recordEvent(env, "checkout_started", {
      tier,
      amount_usd: TIER_PRICE_CENTS[tier] / 100,
      user_sub: session.userSub,
    });
    return new Response(null, { status: 303, headers: { Location: created.data.url } });
  }
  if (path === "/api/pay/return" && request.method === "GET") {
    const sessionId = url.searchParams.get("session_id") || "";
    if (!sessionId) return new Response(null, { status: 302, headers: { Location: "/pricing/" } });
    const looked = await stripe(env, `/checkout/sessions/${encodeURIComponent(sessionId)}`);
    const paid = looked.data?.payment_status === "paid" || looked.data?.status === "complete";
    const tier = tierFromMeta(looked.data?.metadata);
    const userSub = looked.data?.metadata?.user_sub || looked.data?.client_reference_id;
    if (paid && tier && userSub) {
      await grant(env, userSub, tier, looked.data.customer, looked.data.subscription);
      await recordEvent(env, "purchase", {
        tier,
        amount_usd: (looked.data.amount_total ?? TIER_PRICE_CENTS[tier]) / 100,
        user_sub: userSub,
      });
    }
    return new Response(null, { status: 302, headers: { Location: "/?paid=1" } });
  }
  if (path === "/api/pay/webhook" && request.method === "POST") {
    const secret = env.PAYMENT_WEBHOOK_SECRET || "";
    const raw = await request.text();
    const signature = request.headers.get("stripe-signature") || "";
    // Signature first. A missing secret or a wrong signature is a refusal (400),
    // never a 5xx: the provider retries 5xx, and a forged event must not be retried.
    const ok = secret ? await verifyStripe(secret, raw, signature) : false;
    if (!ok) return json({ error: "bad_signature" }, 400);
    let event;
    try { event = JSON.parse(raw); } catch { return json({ error: "invalid" }, 400); }
    const type = event.type || "";
    const object = event.data?.object || {};
    if (type === "checkout.session.completed") {
      const tier = tierFromMeta(object.metadata);
      const userSub = object.metadata?.user_sub || object.client_reference_id;
      if (tier && userSub) {
        await grant(env, userSub, tier, object.customer, object.subscription);
        await recordEvent(env, "purchase", {
          tier,
          amount_usd: (object.amount_total ?? TIER_PRICE_CENTS[tier]) / 100,
          user_sub: userSub,
        });
      }
    }
    if (type === "customer.subscription.deleted" || type === "customer.subscription.updated") {
      const userSub = object.metadata?.user_sub;
      const status = object.status === "active" || object.status === "trialing" ? "active" : "canceled";
      if (env.DB && userSub) {
        await env.DB.prepare(
          "UPDATE shipsite_entitlements SET status = ?, updated_at = ? WHERE user_sub = ?",
        ).bind(status, new Date().toISOString(), userSub).run();
      }
    }
    if (type === "charge.refunded") {
      const amount = (object.amount_refunded ?? 0) / 100;
      await recordEvent(env, "refund", { amount_usd: amount, charge: object.id });
    }
    return json({ received: true });
  }
  if (path === "/api/pay/portal" && request.method === "GET") {
    const session = await readSession(request, env);
    if (!session) return new Response(null, { status: 302, headers: { Location: "/api/auth/google/start?next=/pricing/" } });
    const row = env.DB
      ? await env.DB.prepare("SELECT provider_customer_id FROM shipsite_entitlements WHERE user_sub = ?").bind(session.userSub).first()
      : null;
    if (!row?.provider_customer_id || !stripeKey(env)) {
      return html(page("No subscription to manage", "This account has no paid plan on file yet."), 404);
    }
    const portal = await stripe(env, "/billing_portal/sessions", {
      method: "POST",
      form: formOf({ customer: row.provider_customer_id, return_url: `${originOf(request)}/pricing/` }),
    });
    if (!portal.data?.url) return html(page("The billing page did not open", "Try again in a moment."), 502);
    return new Response(null, { status: 303, headers: { Location: portal.data.url } });
  }
  return null;
}

async function verifyStripe(secret, payload, header) {
  const parts = Object.fromEntries(header.split(",").map((part) => part.split("=")));
  const timestamp = parts.t;
  const given = parts.v1;
  if (!timestamp || !given) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${payload}`));
  const hex = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return hex === given;
}
