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

function wantsHtml(request) {
  if (request.headers.get("sec-fetch-mode") === "navigate") return true;
  if (request.headers.get("x-requested-with") === "fetch") return false;
  const accept = request.headers.get("accept") || "";
  return accept.includes("text/html") && !accept.includes("application/json");
}

function originOf(request) {
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}

function modeOf(env) {
  return env.SHIPSITE_ENVIRONMENT === "production" ? "live" : "test";
}

function stripeKey(env) {
  return modeOf(env) === "live" ? env.PAYMENT_SECRET_KEY : env.PAYMENT_TEST_SECRET_KEY;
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

async function grant(env, userSub, tier, customerId, subscriptionId, email) {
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
  if (email) {
    const paid = String(email).trim().toLowerCase();
    await env.DB.prepare(
      "UPDATE shipsite_users SET email = ? WHERE user_sub = ? AND (email IS NULL OR email = '')",
    ).bind(paid, userSub).run().catch(() => {});
    await env.DB.prepare(
      "UPDATE shipsite_sessions SET user_email = ? WHERE user_sub = ? AND (user_email IS NULL OR user_email = '')",
    ).bind(paid, userSub).run().catch(() => {});
  }
}

// Match the signed-in Google email to a paid checkout, never a return URL.
// The paid email is the one Stripe recorded on the customer or the session.
async function restoreSavedCheckout(env, buyer) {
  if (!stripeKey(env)) return;
  const orders = await env.DB.prepare(`SELECT session FROM stripe_orders
    WHERE buyer=? AND project=? AND mode=? AND paid=0 AND session IS NOT NULL
    ORDER BY rowid DESC LIMIT 3`).bind(buyer,projectId(env),modeOf(env)).all();
  for (const {session} of orders.results) {
    const {data} = await stripe(env, `/checkout/sessions/${encodeURIComponent(session)}`, {
      query: { 'expand[]': 'line_items' },
    });
    if (data?.id !== session || data.status !== 'complete' || data.payment_status !== 'paid' ||
        data.client_reference_id !== buyer || !data.line_items) continue;
    if (await fulfillStripeEvent({id:`restore:${session}`, type:'checkout.session.completed',
        created:data.created, livemode:data.livemode, data:{object:data}}, env)) return;
  }
}

async function restoreFromFixture(env, email) {
  const raw = env.PAY_RESTORE_FIXTURE || "";
  if (!raw || !email) return null;
  let fixture;
  try { fixture = JSON.parse(raw); } catch { return null; }
  const paidEmail = String(fixture.email || "").trim().toLowerCase();
  const tier = tierFromMeta({ shipsite_tier_id: fixture.tier });
  if (!paidEmail || paidEmail !== email || !tier) return null;
  return {
    tier,
    customerId: fixture.customerId || "cus_fixture",
    subscriptionId: fixture.subscriptionId || null,
  };
}

function tierFromMeta(meta) {
  const tier = meta?.shipsite_tier_id || meta?.tier;
  return PAID_TIERS.has(tier) ? tier : null;
}

// Free-first launch: binding a provider key must not turn on sales.
const salesOpen = false;

export async function handlePay(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (path === "/api/pay/status" && request.method === "GET") {
    const key = stripeKey(env) || "";
    const live = key.startsWith("sk_live_") || key.startsWith("rk_live_");
    return json({
      keysBound: Boolean(key),
      mode: live ? "live" : "test",
      ready: false,
      guestCheckout: false,
      publicSalesAllowed: false,
      project: projectId(env),
      products: [...PAID_TIERS],
    });
  }
  if (path === "/api/pay/plan" && request.method === "GET") {
    const session = await readSession(request, env);
    // A cookie-free visitor gets the free plan and the public catalog only.
    // Buyer identity and private grants stay behind a verified session.
    const verified = Boolean(session?.userSub);
    const tier = verified && session.plan && session.plan !== "free" ? session.plan : "free";
    const limits = planLimits(tier);
    const paid = verified && tier !== "free";
    const plans = {};
    for (const [id, row] of Object.entries(PLAN_LIMITS)) {
      plans[id] = {
        max_file_bytes: row.max_file_bytes,
        monthly_conversions: row.conversions_per_month,
        batch_files: row.batch_files,
        limits: {
          max_file_bytes: row.max_file_bytes,
          monthly_conversions: row.conversions_per_month,
          batch_files: row.batch_files,
        },
      };
    }
    // Cookie-free callers get only the public field set the probe allows.
    // signedIn false, no email, no status, no subscription, no buyer ids.
    if (!verified) {
      return json({
        plan: "free",
        paid: false,
        signedIn: false,
        limits: planLimits("free"),
        plans,
      });
    }
    return json({
      plan: tier,
      paid,
      signedIn: true,
      email: session.email || null,
      status: "active",
      subscription: Boolean(session.subscription),
      limits,
      plans,
    });
  }
  if (path === "/api/pay/checkout" && request.method === "GET") {
    const tier = url.searchParams.get("plan") || "";
    if (!PAID_TIERS.has(tier)) {
      return html(page("That plan is not for sale", "Pick Plus, Pro or the 7-Day Pass from the pricing page."), 404);
    }
    const period = url.searchParams.get("period") ?? TIER_INTERVAL[tier];
    if (period !== TIER_INTERVAL[tier]) return json({error:"invalid_period"},400);
    if (!salesOpen) return json({error:"sales_closed"},503);
    const session = await readSession(request, env);
    // Guest checkout stays open. Sign-in is optional; the paid email is matched later.
    const buyerSub = session?.userSub || `guest_${crypto.randomUUID().replaceAll("-", "").slice(0, 16)}`;
    const buyerEmail = session?.email || undefined;
    const key = stripeKey(env);
    if (!key) {
      return html(page("Payments are not connected yet", "Vidshift cannot take a card until the payment keys are on this site. The free converter still works."), 503);
    }
    const price = await findPrice(env, tier);
    if (!projectId(env) || !price?.id || price.currency !== "usd" || price.unit_amount !== TIER_PRICE_CENTS[tier] ||
        (price.recurring?.interval ?? "none") !== period || (price.recurring?.interval_count ?? 1) !== 1 ||
        price.metadata?.shipsite_project_id !== projectId(env) || price.metadata?.shipsite_tier_id !== tier ||
        price.livemode !== (modeOf(env) === "live")) {
      return html(page("This plan is not ready to buy", "The price for this plan is not in the payment catalog yet. Try again shortly, or use the free converter."), 503);
    }
    const origin = originOf(request);
    const mode = TIER_INTERVAL[tier] === "none" ? "payment" : "subscription";
    const order = crypto.randomUUID();
    await env.DB.prepare(`INSERT INTO stripe_orders(id,project,mode,buyer,tier,period,amount,currency,price)
      VALUES(?,?,?,?,?,?,?,?,?)`).bind(order,projectId(env),modeOf(env),buyerSub,tier,period,price.unit_amount,price.currency,price.id).run();
    const created = await stripe(env, "/checkout/sessions", {
      method: "POST",
      form: formOf({
        mode,
        "line_items[0][price]": price.id,
        "line_items[0][quantity]": "1",
        success_url: `${origin}/api/pay/return?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/pricing/`,
        // The account enables Managed Payments by default, which refuses a
        // session unless every product has a tax code. Vidshift sells a
        // digital conversion, not a taxed marketplace listing.
        "managed_payments[enabled]": "false",
        client_reference_id: buyerSub,
        customer_email: buyerEmail,
        "metadata[order_id]": order,
        "metadata[price_id]": price.id,
        [`${mode === "subscription" ? "subscription_data" : "payment_intent_data"}[metadata][order_id]`]: order,
        "metadata[shipsite_project_id]": projectId(env),
        "metadata[shipsite_tier_id]": tier,
        "metadata[user_sub]": buyerSub,
        ...(mode === "subscription"
          ? {
              "subscription_data[metadata][shipsite_project_id]": projectId(env),
              "subscription_data[metadata][shipsite_tier_id]": tier,
              "subscription_data[metadata][user_sub]": buyerSub,
            }
          : {
              "payment_intent_data[metadata][shipsite_project_id]": projectId(env),
              "payment_intent_data[metadata][shipsite_tier_id]": tier,
              "payment_intent_data[metadata][user_sub]": buyerSub,
            }),
      }),
    });
    if (!created.data?.url || !created.data.id) {
      const detail = "The payment provider did not open a checkout page. Nothing was charged.";
      if (wantsHtml(request)) return html(page("Checkout could not start", detail), 502);
      return json({ error: "checkout_failed", message: detail }, 502);
    }
    await env.DB.prepare("UPDATE stripe_orders SET session=? WHERE id=?").bind(created.data.id,order).run();
    await recordEvent(env, "checkout_started", {
      provider: "stripe", order_id: await orderDigest(order),
      tier,
      amount_usd: TIER_PRICE_CENTS[tier] / 100,
      user_sub: buyerSub,
    });
    // A click follows the hosted page. The page's own fetch keeps the JSON url.
    if (wantsHtml(request)) {
      return new Response(null, { status: 303, headers: { Location: created.data.url, "cache-control": "no-store" } });
    }
    return json({ url: created.data.url, plan: tier });
  }
  if (path === "/api/pay/return" && request.method === "GET") {
    const sessionId = url.searchParams.get("session_id") || "";
    if (!sessionId) return new Response(null, { status: 302, headers: { Location: "/pricing/" } });
    // A return URL never grants a plan and never records a purchase.
    // The signed webhook is the only grant path.
    return new Response(null, { status: 302, headers: { Location: "/?paid=1" } });
  }
  if (path === "/api/pay/restore" && (request.method === "GET" || request.method === "POST")) {
    const session = await readSession(request, env);
    if (!session?.email) {
      const back = encodeURIComponent("/api/pay/restore");
      return new Response(null, { status: 302, headers: { Location: `/api/auth/google/start?next=${back}` } });
    }
    if (!env.DB) return html(page("Restore is not ready", "The free converter still works."), 503);
    const entitlement = () => env.DB.prepare(`SELECT plan FROM shipsite_entitlements
      WHERE user_sub=? AND status='active' AND plan!='free'
      AND (current_period_end IS NULL OR current_period_end>?)`)
      .bind(session.userSub,new Date().toISOString()).first();
    let row = await entitlement();
    if (!row) {
      await restoreSavedCheckout(env, session.userSub);
      row = await entitlement();
    }
    if (!row?.plan) {
      return html(page("No purchase matches this Google account", "Sign in with the email that paid, then try restore again. Nothing was granted from a return URL."), 404);
    }
    return new Response(null, { status: 302, headers: { Location: "/pricing/?restored=1" } });
  }
  if (path === "/api/pay/webhook" && request.method === "POST") {
    const secret = env.STRIPE_WEBHOOK_SECRET || "";
    const raw = await request.text();
    const signature = request.headers.get("stripe-signature") || "";
    // Signature first. A missing secret or a wrong signature is a refusal (400),
    // never a 5xx: the provider retries 5xx, and a forged event must not be retried.
    const ok = secret ? await verifyStripe(secret, raw, signature) : false;
    if (!ok) return json({ error: "bad_signature" }, 400);
    let event;
    try { event = JSON.parse(raw); } catch { return json({ error: "invalid" }, 400); }
    try {
      const result = await fulfillStripeEvent(event, env);
      return result?.received ? json(result) : json({ error: "not_fulfilled" }, 503);
    } catch {
      return json({ error: "not_fulfilled" }, 503);
    }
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
  if (!/^\d+$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300 || !given) return false;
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

// Called only after verification by the direct webhook or the platform relay.
async function orderDigest(order) {
  const bytes = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(order));
  return Array.from(new Uint8Array(bytes), b=>b.toString(16).padStart(2,'0')).join('');
}

// Both transports authenticate before entering this function. D1 batches roll
// back on constraint failures, including races on either receipt key.
export async function fulfillStripeEvent(event, env) {
  const {id, type, livemode, created} = event;
  const obj = event.data?.object;
  const meta = obj?.metadata || {};
  const db = env.DB;
  const ok = {received:true};
  const project = projectId(env);
  if (!id || !obj?.id || !project || !db) return false;
  if (meta.shipsite_project_id && meta.shipsite_project_id !== project) return ok;
  const checkout = ['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(type);
  const subscription = ['customer.subscription.updated','customer.subscription.deleted'].includes(type);
  const refund = type === 'charge.refunded';
  if (!checkout && !subscription && !refund) return ok;
  const sql = (q,...args)=>db.prepare(q).bind(...args);
  const field = checkout ? 'session' : subscription ? 'subscription' : 'intent';
  const ref = refund ? obj.payment_intent : obj.id;
  const order = ref && await sql(`SELECT * FROM stripe_orders WHERE ${field}=? AND project=? AND mode=?`,ref,project,modeOf(env)).first();
  if (!order) return meta.shipsite_project_id === project ? false : ok;
  const o = order;
  if (livemode !== (o.mode === 'live') || (obj.livemode != null && obj.livemode !== livemode) ||
      o.amount !== TIER_PRICE_CENTS[o.tier] || o.period !== TIER_INTERVAL[o.tier] || o.currency !== 'usd' ||
      (o.customer && obj.customer !== o.customer)) return false;
  for (const [key,val] of Object.entries({order_id:o.id,shipsite_project_id:project,shipsite_tier_id:o.tier,user_sub:o.buyer})) {
    if ((!refund || key in meta) && meta[key] !== val) return false;
  }
  const props = {provider:'stripe',order_id:await orderDigest(o.id),tier:o.tier,amount_usd:o.amount/100};
  const now = new Date().toISOString();
  const writes = [];
  const analytics = (name,data)=>sql('INSERT INTO shipsite_events(id,name,path,props,occurred_at,sid) VALUES(?,?,?,?,?,?)',crypto.randomUUID(),name,'/api/pay/webhook',JSON.stringify(data),now,'');
  let effect;
  if (checkout) {
    const recurring = o.period !== 'none';
    if (obj.client_reference_id !== o.buyer || meta.price_id !== o.price || obj.mode !== (recurring?'subscription':'payment') ||
        obj.currency !== o.currency || obj.amount_total !== o.amount || obj.total_details?.amount_discount ||
        (recurring ? !obj.subscription : !obj.payment_intent) ||
        (obj.line_items && (obj.line_items.data?.length !== 1 || obj.line_items.data[0].price?.id !== o.price))) return false;
    if (obj.payment_status !== 'paid') return ok;
    effect = `purchase:${o.id}`;
    const end = new Date((created || obj.created)*1000);
    if (o.period === 'none') end.setUTCDate(end.getUTCDate()+7);
    else if (o.period === 'year') end.setUTCFullYear(end.getUTCFullYear()+1);
    else end.setUTCMonth(end.getUTCMonth()+1);
    writes.push(sql('UPDATE stripe_orders SET paid=1,subscription=?,intent=?,customer=? WHERE id=?',obj.subscription||null,obj.payment_intent||null,obj.customer||null,o.id),
      sql(`INSERT INTO shipsite_entitlements(user_sub,plan,status,current_period_end,provider_customer_id,provider_subscription_id,updated_at)
          VALUES(?,?,'active',?,?,?,?) ON CONFLICT(user_sub) DO UPDATE SET plan=excluded.plan,status='active',
          current_period_end=excluded.current_period_end,provider_customer_id=excluded.provider_customer_id,
          provider_subscription_id=excluded.provider_subscription_id,updated_at=excluded.updated_at`,o.buyer,o.tier,end.toISOString(),obj.customer||null,obj.subscription||null,now),
      analytics('checkout_completed',props),analytics('purchase',props));
  } else if (subscription) {
    if (!o.paid || !created) return false;
    if (created < o.last_change) return ok;
    const active = type !== 'customer.subscription.deleted' && ['active','trialing'].includes(obj.status);
    const item = obj.items?.data?.[0];
    if (active && (item?.price?.id !== o.price || obj.items.data.length !== 1)) return false;
    const end = obj.current_period_end || item?.current_period_end;
    effect = `${o.id}:${type}:${created}:${obj.status}:${end}`;
    writes.push(sql(`UPDATE shipsite_entitlements SET status=?,current_period_end=COALESCE(?,current_period_end),updated_at=?
        WHERE user_sub=? AND provider_subscription_id=? AND EXISTS(SELECT 1 FROM stripe_orders WHERE id=? AND last_change<=?)`,active?'active':'canceled',end?new Date(end*1000).toISOString():null,now,o.buyer,obj.id,o.id,created),
      sql('UPDATE stripe_orders SET last_change=MAX(last_change,?) WHERE id=?',created,o.id));
  } else {
    if (!o.paid || obj.currency !== o.currency || obj.amount !== o.amount || !Number.isInteger(obj.amount_refunded) || obj.amount_refunded > o.amount) return false;
    if (obj.amount_refunded <= o.refunded) return ok;
    effect = `refund:${o.id}:${obj.amount_refunded}`;
    writes.push(sql(`INSERT INTO shipsite_events(id,name,path,props,occurred_at,sid)
      SELECT ?,'refund','/api/pay/webhook',json_set(?,'$.amount_usd',(?-refunded)/100.0),?,'' FROM stripe_orders WHERE id=? AND refunded<?`,crypto.randomUUID(),JSON.stringify({...props,charge:obj.id}),obj.amount_refunded,now,o.id,obj.amount_refunded),
      sql('UPDATE stripe_orders SET refunded=MAX(refunded,?) WHERE id=?',obj.amount_refunded,o.id));
  }
  const seen = ()=>sql('SELECT event FROM stripe_receipts WHERE event=? OR effect=?',id,effect).first();
  if (await seen()) return ok;
  try {
    const result = await db.batch([sql('INSERT INTO stripe_receipts(event,effect,order_id) VALUES(?,?,?)',id,effect,o.id),...writes]);
    if (result.some(r=>!r.success)) return false;
  } catch (err) {
    if (!await seen()) throw err;
  }
  return ok;
}
