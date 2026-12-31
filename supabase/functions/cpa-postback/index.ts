// AdBlueMedia postback — বাংলাদেশের ভিজিটর অফার শেষ করলে AdBlueMedia এখানে খবর পাঠায়,
// তখন তার অর্ডার (orders টেবিল, order_id = "cpa_…") "paid" হয় আর thanks.html-এর ডাউনলোড খুলে যায়।
//
// AdBlueMedia → Account → Postback-এ এই URL বসাও (<project> আর <SECRET> বদলে):
//   https://<project>.supabase.co/functions/v1/cpa-postback?secret=<SECRET>&s1={s1}&lead={lead_id}&payout={payout_cents}&offer={offer_name}&cc={country_code}
//
// Secrets (Supabase → Edge Functions → Secrets):
//   CPA_POSTBACK_SECRET — ওপরের <SECRET>-এর সঙ্গে হুবহু এক (লম্বা র‍্যান্ডম লেখা)
//   CPA_COUNTRIES       — কোন দেশের লিড মানা হবে, কমা দিয়ে (না দিলে "BD")
// এই function-এ "Verify JWT" বন্ধ রাখতে হবে — AdBlueMedia লগইন টোকেন পাঠায় না, তার বদলে secret মেলানো হয়।

const SECRET = Deno.env.get("CPA_POSTBACK_SECRET") ?? "";
const COUNTRIES = (Deno.env.get("CPA_COUNTRIES") ?? "BD").split(",").map((c) => c.trim().toUpperCase()).filter(Boolean);
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

async function db(path: string, init: RequestInit = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(init.headers ?? {}),
    },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error("db: " + JSON.stringify(body));
  return body;
}

const text = (s: string, status = 200) => new Response(s, { status, headers: { "Content-Type": "text/plain" } });

Deno.serve(async (req) => {
  if (req.method !== "GET" && req.method !== "POST") return text("GET only", 405);
  if (!SECRET || !SUPABASE_URL || !SERVICE_KEY) return text("secrets not set", 500);

  const q = new URL(req.url).searchParams;
  if (!same(q.get("secret") ?? "", SECRET)) return text("bad secret", 401);

  const claim = (q.get("s1") ?? "").trim();
  const lead = (q.get("lead") ?? "").replace(/[^\w-]/g, "").slice(0, 40);
  const cents = Math.max(0, parseInt(q.get("payout") ?? "0", 10) || 0);
  const offer = (q.get("offer") ?? "").slice(0, 120);
  const cc = (q.get("cc") ?? "").trim().toUpperCase().slice(0, 4);

  // আমাদের অর্ডার না হলে (অন্য locker-এর লিড) চুপচাপ ok — নইলে AdBlueMedia বারবার পাঠাবে
  if (!/^cpa_[0-9a-f]{24}$/.test(claim)) return text("ignored");
  const rows = await db(`orders?order_id=eq.${claim}&select=id,status,method,error,payment_id&limit=1`);
  const o = rows?.[0];
  if (!o) return text("no order");
  // offer.js-এর পথ ("cpa self"): দুটো অফার, দেশ অনেক; এখানে শুধু লেখা থাকে কোনটা হয়েছে, খোলে shop → cpa_open
  if (o.method === "cpa self") {
    const id = `lead_${lead}`;
    if (!lead || String(o.payment_id || "").split(" ").includes(id)) return text("ok");
    const one = `${offer.replace(/ \+ /g, " ") || "offer"} $${(cents / 100).toFixed(2)}`;
    await db(`orders?id=eq.${o.id}`, {
      method: "PATCH",
      body: JSON.stringify({ payment_id: `${o.payment_id || ""} ${id}`.trim().slice(0, 120), error: (o.error ? `${o.error} + ${one}` : `অফার: ${one}`).slice(0, 300) }),
    });
    return text("ok");
  }
  if (o.status === "paid") return text("ok"); // একই লিড দু'বার এলে

  const method = `cpa $${(cents / 100).toFixed(2)}`.slice(0, 40);
  if (cc && COUNTRIES.length && !COUNTRIES.includes(cc)) {
    await db(`orders?id=eq.${o.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        status: "failed",
        payment_id: lead ? `lead_${lead}` : "",
        method,
        error: `অফার হয়েছে, কিন্তু দেশ ${cc} (শুধু ${COUNTRIES.join("/")}-এর জন্য খোলা)${offer ? ` · ${offer}` : ""}`.slice(0, 300),
        failed_at: new Date().toISOString(),
      }),
    });
    return text("ok");
  }

  await db(`orders?id=eq.${o.id}`, {
    method: "PATCH",
    body: JSON.stringify({
      status: "paid",
      payment_id: lead ? `lead_${lead}` : "",
      method,
      error: offer ? `অফার: ${offer}`.slice(0, 300) : "",
      paid_at: new Date().toISOString(),
    }),
  });
  return text("ok");
});
