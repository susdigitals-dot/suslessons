// পেমেন্ট হলেই কেনা জিনিস ক্রেতার ইমেইলে পাঠায় (Resend দিয়ে)।
// এই function-এ "Verify JWT" বন্ধ রাখতে হবে; নিচে তিন রকম ডাকের আলাদা আলাদা যাচাই আছে:
//   ১. razorpay-webhook আর shop:  { order_id }, header x-internal = service role key
//      shop, ক্রেতা নিজে ইমেইল লিখে চাইলে: { action: "resend", order_id, to }, একই header
//   ২. admin → অর্ডার:            { action: "resend", order_id, to? }, admin-এর লগইন টোকেন
//   ৩. Resend:                    email.delivered / bounced / failed / suppressed, svix-signature
//
// Secrets: RESEND_API_KEY, RESEND_WEBHOOK_SECRET ; ইচ্ছে হলে MAIL_FROM, MAIL_REPLY_TO
// RESEND_API_KEY না থাকলে কিছুই পাঠায় না, বিক্রি আগের মতোই চলে।
// একই অর্ডারে দু'দিক থেকে ডাক এলেও একবারই যায়: mail_status '' থেকে 'sending' যে করতে পারে, সে-ই পাঠায়।

const API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const HOOK_SECRET = Deno.env.get("RESEND_WEBHOOK_SECRET") ?? "";
const FROM = Deno.env.get("MAIL_FROM") ?? "sus.lessons <khata@mail.suslessons.in>";
const REPLY_TO = Deno.env.get("MAIL_REPLY_TO") ?? "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const FILES_BASE = "https://sus-files.sus-digitals.workers.dev";

// শুধু এই তালিকার জিনিস ইমেইলে যায় (৩৬-এ ছক্কা, আর ৩০ ডিসেম্বর ২০২৬ থেকে টাকার খাতা); বাকি সব প্রোডাক্ট আগের মতোই চলে।
// নতুন কিছু জুড়লে shop function আর admin.js-এর MAIL_PRODUCTS-এও জোড়ো।
// pdf থাকলে ফাইলটা ইমেইলের সঙ্গে জোড়া যায়, সঙ্গে ডাউনলোডের বোতামও থাকে; বড় ফাইলে pdf দিও না, Gmail ফেরত দেয়।
const ITEMS: Record<string, { name: string; pdf?: string; filename?: string }> = {
  "chhokka-36": { name: "৩৬-এ ছক্কা", pdf: "chhokka-36/Chhokka_36.pdf", filename: "Chhokka_36.pdf" },
  "takar-khata": { name: "টাকার খাতা" },   // ৯টা PDF, একসঙ্গে ৩০ MB-র বেশি: জোড়া যায় না, শুধু ডাউনলোডের বোতাম
};

async function db(path: string, init: RequestInit = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json", Prefer: "return=representation" },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error("db: " + JSON.stringify(body));
  return body;
}
const patch = (filter: string, body: Record<string, unknown>) => db(`orders?${filter}`, { method: "PATCH", body: JSON.stringify(body) });

// Resend-এর webhook সই (Svix): HMAC-SHA256("id.timestamp.body"), চাবি whsec_-এর পরের base64
async function signed(raw: string, h: Headers) {
  const id = h.get("svix-id") ?? "", t = h.get("svix-timestamp") ?? "";
  if (!HOOK_SECRET || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const secret = Uint8Array.from(atob(HOOK_SECRET.replace(/^whsec_/, "")), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("raw", secret, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${t}.${raw}`)));
  const want = btoa(String.fromCharCode(...sig));
  return (h.get("svix-signature") ?? "").split(" ").some((x) => x.startsWith("v1,") && same(x.slice(3), want));
}
function same(a: string, b: string) {
  if (!a || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// ঠিক ইমেইল না হলে "" ; void@razorpay.com = Razorpay ইমেইল না পেলে যেটা বসায়
function address(v: unknown) {
  const m = String(v ?? "").trim().toLowerCase();
  return m.length <= 120 && /^[^\s@<>",;]+@[^\s@<>",;]+\.[a-z]{2,}$/.test(m) && m !== "void@razorpay.com" ? m : "";
}

function message(o: any, to: string) {
  const item = ITEMS[o.product];
  const url = `https://suslessons.in/thanks.html?t=${o.token}`;
  const wa = "https://wa.me/918016215407";
  const line = item.pdf ? "PDF ফাইলটা এই ইমেইলের সঙ্গেই জোড়া আছে। না খুললে নিচের বোতাম থেকে নামিয়ে নাও।" : "নিচের বোতামটা চাপলেই সব ফাইল নামাতে পারবে।";
  const html = `<!doctype html><html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0;background:#faf5ea;padding:24px 12px;font-family:'Anek Bangla','Noto Sans Bengali',Arial,sans-serif;color:#2a1a1d">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fffdf8;border:1px solid #eadfca;border-radius:18px"><tr><td style="padding:30px 26px">
<p style="margin:0 0 6px;font-size:15px;color:#6f5f58">sus.lessons</p>
<h1 style="margin:0 0 14px;font-size:25px;line-height:1.35;color:#3e2228">তোমার ${item.name} এসে গেছে</h1>
<p style="margin:0 0 22px;font-size:18px;line-height:1.6">পেমেন্ট হয়ে গেছে, ধন্যবাদ। ${line}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="#b8322a" style="border-radius:12px"><a href="${url}" style="display:block;padding:17px 20px;font-size:20px;font-weight:700;color:#ffffff;text-decoration:none">ডাউনলোড করো</a></td></tr></table>
<p style="margin:22px 0 0;font-size:15px;line-height:1.6;color:#6f5f58">এই ইমেইলটা রেখে দাও, পরে আবার নামাতে পারবে। লিঙ্কটা শুধু তোমার জন্য।<br>অসুবিধে হলে <a href="${wa}" style="color:#178048">WhatsApp-এ লেখো</a>।</p>
</td></tr></table></td></tr></table></body></html>`;
  return {
    from: FROM, to: [to], subject: `তোমার ${item.name} এসে গেছে`, html,
    text: `তোমার ${item.name} এসে গেছে।\n\nপেমেন্ট হয়ে গেছে, ধন্যবাদ।\nডাউনলোড: ${url}\n\nঅসুবিধে হলে WhatsApp: ${wa}`,
    ...(REPLY_TO ? { reply_to: REPLY_TO } : {}),
    ...(item.pdf ? { attachments: [{ path: `${FILES_BASE}/${item.pdf}?t=${o.token}`, filename: item.filename }] } : {}),
  };
}

// 'sending' করা অর্ডারটা পাঠায়; নেট বা Resend-এর সাময়িক গোলমালে ৩ বার চেষ্টা
async function send(o: any) {
  const mine = `order_id=eq.${encodeURIComponent(o.order_id)}`;
  const to = address(o.mail_to) || address(o.email);
  let error = "";
  if (!to) error = "ইমেইল নেই";
  for (let i = 0; !error && i < 3; i++) {
    if (i) await new Promise((r) => setTimeout(r, 1500 * i));
    let res: Response;
    try {
      res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        // একই চেষ্টায় উত্তর হারিয়ে গিয়ে আবার পাঠালেও Resend দু'বার পাঠায় না
        headers: { Authorization: `Bearer ${API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": `${o.order_id}/${o.mail_at}` },
        body: JSON.stringify(message(o, to)),
        signal: AbortSignal.timeout(30000),
      });
    } catch (e) {
      if (i === 2) error = "Resend-এ পৌঁছনো গেল না: " + String(e).slice(0, 150);
      continue;
    }
    const m = await res.json().catch(() => ({}));
    if (res.ok) {
      await patch(mine, { mail_id: m.id ?? "", mail_status: "sent", mail_error: "" });
      return { ok: true };
    }
    if ((res.status >= 500 || res.status === 429) && i < 2) continue;
    error = String(m.message || `Resend ${res.status}`).slice(0, 300);
  }
  await patch(mine, { mail_status: "failed", mail_error: error });
  return { ok: false, error };
}

// Resend-এর খবর। mail_id দিয়ে মেলে; আমাদের সেভ হওয়ার আগেই খবর এলে 409 → Resend পরে আবার পাঠায়।
const NEWS: Record<string, string> = { "email.delivered": "delivered", "email.bounced": "failed", "email.failed": "failed", "email.suppressed": "failed" };
async function status(raw: string, h: Headers) {
  if (!(await signed(raw, h))) return 401;
  const ev = JSON.parse(raw), to = NEWS[ev.type], d = ev.data ?? {};
  if (!to || !d.email_id) return 200;
  const error = to === "failed" ? String(d.bounce?.message || d.failed?.reason || "ঠিকানায় পৌঁছয়নি").slice(0, 300) : "";
  const hit = await patch(`mail_id=eq.${encodeURIComponent(d.email_id)}`, { mail_status: to, mail_error: error });
  return hit.length || Date.now() - Date.parse(ev.created_at) > 6e5 ? 200 : 409;
}

async function isAdmin(auth: string) {
  if (!auth.startsWith("Bearer ")) return false;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/is_admin`, { method: "POST", headers: { apikey: SERVICE_KEY, Authorization: auth, "Content-Type": "application/json" }, body: "{}" });
  return res.ok && (await res.json().catch(() => false)) === true;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  const cors = {
    "Access-Control-Allow-Origin": /^(https:\/\/(www\.)?suslessons\.in|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/.test(origin) ? origin : "https://suslessons.in",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
  const reply = (body: unknown, code = 200) => new Response(JSON.stringify(body), { status: code, headers: { ...cors, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "POST only" }, 405);

  try {
    const raw = await req.text();
    if (req.headers.get("svix-signature")) return reply({}, await status(raw, req.headers));

    const b = JSON.parse(raw || "{}");
    const internal = !!SERVICE_KEY && same(req.headers.get("x-internal") ?? "", SERVICE_KEY);
    const resend = b.action === "resend" && (internal || (await isAdmin(req.headers.get("authorization") ?? "")));
    if (!internal && !resend) return reply({ error: "not allowed" }, 401);
    if (!API_KEY) return reply({ error: "ইমেইল পাঠানো এখনও চালু হয়নি (RESEND_API_KEY নেই)", off: true }, resend ? 409 : 200);

    const products = Object.keys(ITEMS).join(",");
    const mine = `order_id=eq.${encodeURIComponent(String(b.order_id ?? ""))}&status=eq.paid&product=in.(${products})`;
    const change: Record<string, unknown> = { mail_status: "sending", mail_error: "", mail_at: new Date().toISOString() };
    if (resend && b.to) {
      const to = address(b.to);
      if (!to) return reply({ error: "ইমেইলটা ঠিক নয়" }, 400);
      change.mail_to = to;
    }
    // নিজে থেকে একবারই; admin "আবার পাঠাও" চাপলে যতবার খুশি
    const [o] = await patch(resend ? mine : `${mine}&mail_status=eq.`, change);
    if (!o) return resend ? reply({ error: "paid অর্ডার পাওয়া গেল না" }, 404) : reply({ skipped: true });
    // পেমেন্টে ইমেইল দেয়নি: এটা ভুল নয়, ডাউনলোডের পাতায় চাইলে তখন পাঠানো হবে
    if (!resend && !address(o.mail_to) && !address(o.email)) {
      await patch(`order_id=eq.${encodeURIComponent(o.order_id)}`, { mail_status: "", mail_at: null });
      return reply({ skipped: true });
    }
    const r = await send(o);
    return reply(r, r.ok || !resend ? 200 : 502);
  } catch (e) {
    console.error(e);
    return reply({ error: "server" }, 500);
  }
});
