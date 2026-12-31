// বিক্রি — Razorpay order বানায়, পেমেন্ট যাচাই করে, আর private ফাইলের অল্প সময়ের ডাউনলোড লিঙ্ক দেয়।
// সাইটের thalar-hisab.html আর thanks.html থেকে ডাকা হয় (body-তে { action, ... })।
//
// Secrets (Supabase → Edge Functions → Secrets): RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET (চায়ের জন্য আগেই আছে)
// SUPABASE_URL আর SUPABASE_SERVICE_ROLE_KEY Supabase নিজেই দেয়।
// ফাইল থাকে private bucket "products"-এ। দাম এখানেই লেখা, সাইট থেকে পাঠানো দাম মানা হয় না।
//
//   price    { product }                           → { price, full, early, left, sold, recent }
//                                                    (পাতায় এখনকার দাম; sold = মোট বিক্রি, recent = শেষ কয়েকটা বিক্রি
//                                                     শুধু কতো মিনিট আগে আর কোন দেশ — নাম/ফোন/ইমেইল কখনো যায় না)
//   order    { product, tz, mail?, addons?, details? }  (mail = যে ইমেইলে জিনিসটা যাবে)
//                                                    → { order_id, amount, key, name }   (tz = ব্রাউজারের টাইমজোন, দেশ বোঝার জন্য)
//   verify   { order_id, payment_id, signature }   → { token }        (Razorpay popup-এর handler থেকে)
//   info     { token }                             → { name, left }
//   link     { token }                             → { url, left }    (১০ মিনিটের লিঙ্ক; যতবার খুশি, downloads শুধু গোনা হয়)
//   check    { token, file }                       → { ok, download }  (Cloudflare Worker sus-files জিজ্ঞেস করে: এই অর্ডারে এই ফাইল আছে কি না)
//                                                    (`books` থাকলে { files: [{ n, name, url }], left }, ১ ঘণ্টার লিঙ্ক)
//   mail     { token, to }                         → { ok }           (কেনা ফাইল ইমেইলে পাঠায়; শুধু MAIL_PRODUCTS, এক অর্ডারে MAIL_MAX বার)
//   find     { utr }                               → { token }        (UPI-র ১২ সংখ্যার UTR, বা Razorpay-র pay_ নম্বর)
//   recover  { payment_id, who }                   → { token }        (who = পেমেন্টের ইমেইল বা ফোন নম্বর)
//   cpa_start { product, tz }                      → { claim }        (বাংলাদেশ: অফার দিয়ে আনলক, claim যায় locker-এর s1-এ)
//   cpa_check { claim }                            → { token } | { pending } | { error }
//                                                    (অফার শেষ হলে cpa-postback function অর্ডারটা paid করে)
//   cpa_start { product, tz, self: true }          → { claim, left }  (assets/js/offer.js: ভারতের বাইরে, অফার → ১৫ মিনিট → স্ক্রিনশট)
//   cpa_state { claim }                            → { left, done }   (কতো সেকেন্ড বাকি, কোন অফারের postback এসেছে)
//   cpa_open  { claim }                            → { token }        (১৫ মিনিট না হলে { error: "wait" })

// early: শুরুর কম দাম, শুধু প্রথম `slots` জন পাবে (`since`-এর পর থেকে গোনা, ওই দামে paid অর্ডার)।
// slots ভরে গেলেই order() নিজে থেকে পুরো দাম (price) নেয়; পাতাও price action থেকে সেটাই দেখায়।
// admin → দাম থেকে বদলানো যায়: settings টেবিলের "price:<slug>" সারি { full, early, slots, since }।
// সেই সারি না থাকলে (বা ভুল থাকলে) নিচের দামই চলে।
type Early = { price: number; slots: number; since: string };
// একটা জিনিসে আলাদা আলাদা বই থাকলে (books): এক দামে সবগুলো যায় (আগের অর্ডারে কম বই বাছা থাকলে সেগুলোই)
type Book = { name: string; file: string };
// bonus: এটা সবার সঙ্গে যায়। closed: আলাদা করে আর বিক্রি হয় না, আগের কেনা থাকলে নামানো যায়।
// addons: ফাইল নয়, কাজের অর্ডার (বাড়ির প্ল্যান)। দাম = তলা অনুযায়ী tiers + বাছা অ্যাডঅন; ফর্মের উত্তর orders.details-এ থাকে।
type Addon = { name: string; price: number };
const PRODUCTS: Record<string, { name: string; price: number; early?: Early; file: string; download: string; books?: Book[]; bonus?: Book; closed?: boolean; addons?: Record<string, Addon>; tiers?: Record<string, number> }> = {
  // দাম বদলালে assets/js/barir-form.js-এর TIERS আর ADDONS-ও বদলাও (ওখানেরটা শুধু দেখানোর)
  "barir-plan": {
    name: "বাড়ির প্ল্যান",
    price: 2000,
    file: "",
    download: "",
    tiers: { 1: 2000, 2: 2500, 3: 3000, 4: 3500 },   // এখন কত তলা হবে
    addons: {
      cost: { name: "কোন কাজে কত টাকা লাগবে", price: 49 },
      electric: { name: "ইলেকট্রিকের প্ল্যান", price: 199 },
      plumbing: { name: "জল আর পাইপের প্ল্যান", price: 199 },
      colour: { name: "রঙের আইডিয়া", price: 99 },
      front: { name: "সামনের আর চারপাশের 3D ছবি", price: 499 },
      material: { name: "মালপত্রের হিসেব", price: 299 },
      interior: { name: "ঘর সাজানোর প্ল্যান", price: 299 },
    },
  },
  "thalar-hisab": {
    name: "থালার হিসেব",
    price: 349,
    early: { price: 179, slots: 1, since: "2026-12-08T16:14:00Z" },
    file: "thalar-hisab/Thalar_Hisab_Bundle.zip",
    download: "Thalar_Hisab_Bundle.zip",
  },
  "takar-khata": {
    name: "টাকার খাতা",
    price: 179,
    file: "",
    download: "",
    books: [
      { name: "ছাত্রের বই", file: "takar-khata/1_Chhatro.pdf" },
      { name: "চাকুরিজীবীর বই", file: "takar-khata/2_Chakurijibi.pdf" },
      { name: "ক্ষুদ্র ব্যবসায়ীর বই", file: "takar-khata/3_Byabosayi.pdf" },
      { name: "দোকানদারের বই", file: "takar-khata/4_Dokandar.pdf" },
      { name: "শ্রমিকের বই", file: "takar-khata/5_Shromik.pdf" },
      { name: "গৃহবধূর বই", file: "takar-khata/6_Grihobodhu.pdf" },
      { name: "একা থাকে যারা, তাদের বই", file: "takar-khata/7_Eka.pdf" },
      { name: "বয়স্কদের বই", file: "takar-khata/8_Boyosko.pdf" },
    ],
    bonus: { name: "এগিয়ে থাকার খাতা", file: "egiye-thaka/Egiye_Thakar_Khata.pdf" },
  },
  "dujoner-khata": {
    name: "দুজনের খাতা",
    price: 20,
    file: "dujoner-khata/Dujoner_Khata.pdf",
    download: "Dujoner_Khata.pdf",
  },
  "chhokka-36": {
    name: "৩৬-এ ছক্কা",
    price: 36,
    file: "chhokka-36/Chhokka_36.pdf",
    download: "Chhokka_36.pdf",
  },
  // প্রথমে ৭টা রঙিন, তারপর একই ৭টা সাদাকালো (products/hatekhori)
  "takar-hatekhori": {
    name: "টাকার হাতেখড়ি",
    price: 179,
    file: "",
    download: "",
    books: [
      { name: "শুরু এখানে (আগে এটা)", file: "takar-hatekhori/0_Shuru_Ekhane.pdf" },
      { name: "পাড়ার বাজার", file: "takar-hatekhori/1_Parar_Bazar.pdf" },
      { name: "ঠগ ধরার গোয়েন্দা", file: "takar-hatekhori/2_Thog_Dhorar_Goyenda.pdf" },
      { name: "বাড়ির ব্যাঙ্ক", file: "takar-hatekhori/3_Barir_Bank.pdf" },
      { name: "জমানোর চার্ট", file: "takar-hatekhori/4_Jomanor_Chart.pdf" },
      { name: "তিন ঘরের ভাঁড়", file: "takar-hatekhori/5_Tin_Ghorer_Bhar.pdf" },
      { name: "১৮ বছরের আমাকে চিঠি", file: "takar-hatekhori/6_Athero_Bochorer_Amake_Chithi.pdf" },
      { name: "শুরু এখানে (সাদাকালো)", file: "takar-hatekhori/0_Shuru_Ekhane_Sada_Kalo.pdf" },
      { name: "পাড়ার বাজার (সাদাকালো)", file: "takar-hatekhori/1_Parar_Bazar_Sada_Kalo.pdf" },
      { name: "ঠগ ধরার গোয়েন্দা (সাদাকালো)", file: "takar-hatekhori/2_Thog_Dhorar_Goyenda_Sada_Kalo.pdf" },
      { name: "বাড়ির ব্যাঙ্ক (সাদাকালো)", file: "takar-hatekhori/3_Barir_Bank_Sada_Kalo.pdf" },
      { name: "জমানোর চার্ট (সাদাকালো)", file: "takar-hatekhori/4_Jomanor_Chart_Sada_Kalo.pdf" },
      { name: "তিন ঘরের ভাঁড় (সাদাকালো)", file: "takar-hatekhori/5_Tin_Ghorer_Bhar_Sada_Kalo.pdf" },
      { name: "১৮ বছরের আমাকে চিঠি (সাদাকালো)", file: "takar-hatekhori/6_Athero_Bochorer_Amake_Chithi_Sada_Kalo.pdf" },
    ],
  },
  // PDF দুটো R2-তে; সঙ্গে ফোনের ক্যালকুলেটর /kouto-hisab/ (বোতামটা thanks.html-এ)। products/kouto
  "kouto-bhora-songsar": {
    name: "কৌটো ভরা সংসার",
    price: 20,
    file: "",
    download: "",
    books: [
      { name: "কৌটো ভরা সংসার (রঙিন)", file: "kouto-bhora-songsar/Kouto_Bhora_Songsar.pdf" },
      { name: "কৌটো ভরা সংসার (সাদাকালো)", file: "kouto-bhora-songsar/Kouto_Bhora_Songsar_Sada_Kalo.pdf" },
    ],
  },
  "egiye-thaka": {
    name: "এগিয়ে থাকার খাতা",
    price: 179,
    closed: true,
    file: "egiye-thaka/Egiye_Thakar_Khata.pdf",
    download: "Egiye_Thakar_Khata.pdf",
  },
};
// কেনার পরে চাইলে ইমেইলে যায় (mail-send-এর ITEMS-এও থাকতে হবে)
const MAIL_PRODUCTS = ["chhokka-36", "takar-khata"];
const MAIL_MAX = 5;
const LINK_SECONDS = 600;
const BOOK_LINK_SECONDS = 3600;   // কয়েকটা বই একে একে নামাতে সময় লাগে
// ফাইল এখন Cloudflare R2-তে (bucket sus-products), Worker sus-files দিয়ে নামে: ডাউনলোডের কোনো খরচ নেই।
// খালি রাখলে আগের মতো Supabase Storage-এর signed লিংক (products bucket-এ ফাইলগুলো এখনও আছে)।
const FILES_BASE = "https://sus-files.sus-digitals.workers.dev";

const KEY_ID = Deno.env.get("RAZORPAY_KEY_ID") ?? "";
const KEY_SECRET = Deno.env.get("RAZORPAY_KEY_SECRET") ?? "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const allowed = (o: string) =>
  /^https:\/\/(www\.)?suslessons\.in$/.test(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);

// ── ছোট সাহায্যকারী ───────────────────────────
const rzpAuth = () => "Basic " + btoa(`${KEY_ID}:${KEY_SECRET}`);

async function rzp(path: string, init: RequestInit = {}) {
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    ...init,
    headers: { Authorization: rzpAuth(), "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  const body = await res.json().catch(() => ({}));
  return { ok: res.ok, body };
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

async function findOrder(col: string, val: string) {
  const rows = await db(`orders?${col}=eq.${encodeURIComponent(val)}&select=*&limit=1`);
  return rows?.[0] ?? null;
}

async function hmacHex(secret: string, body: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

const newToken = () => [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");
const digits = (s: string) => String(s ?? "").replace(/\D/g, "").slice(-10);
const str = (v: unknown, max = 100) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// ইমেইলে পাঠানো (mail-send function): উত্তর দেওয়ার পরে পেছনে চলে, ব্যর্থ হলেও বিক্রি আটকায় না
function sendMail(orderId: string) {
  const job = fetch(`${SUPABASE_URL}/functions/v1/mail-send`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-internal": SERVICE_KEY },
    body: JSON.stringify({ order_id: orderId }),
  }).then(async (r) => { if (!r.ok) console.error("mail-send", r.status, await r.text()); }).catch((e) => console.error("mail-send", e));
  (globalThis as any).EdgeRuntime?.waitUntil(job);
}

// Razorpay থেকে পেমেন্ট এনে মেলায়; authorized থাকলে capture করে; ঠিক থাকলে অর্ডার paid করে
async function settle(order: any, paymentId: string) {
  let { ok, body: p } = await rzp(`/payments/${encodeURIComponent(paymentId)}`);
  if (!ok || p.order_id !== order.order_id || Number(p.amount) !== order.amount * 100 || p.currency !== "INR") {
    return { error: "payment_mismatch" };
  }
  if (p.status === "authorized") {
    const cap = await rzp(`/payments/${encodeURIComponent(paymentId)}/capture`, {
      method: "POST",
      body: JSON.stringify({ amount: p.amount, currency: "INR" }),
    });
    if (cap.ok) p = cap.body;
  }
  if (p.status !== "captured") return { error: "not_captured" };
  if (order.status === "refunded") return { error: "refunded" };
  if (order.status !== "paid") {
    await db(`orders?order_id=eq.${encodeURIComponent(order.order_id)}`, {
      method: "PATCH",
      body: JSON.stringify({
        status: "paid",
        payment_id: p.id,
        email: p.email ?? "",
        contact: p.contact ?? "",
        paid_at: new Date().toISOString(),
      }),
    });
    sendMail(order.order_id);   // webhook-ও ডাকে; যেটা আগে পৌঁছয় সেটাই পাঠায়, দু'বার যায় না
  }
  return { payment: p };
}

// admin-এ রাখা দাম (settings → "price:<slug>"); না থাকলে কোডের দাম
async function priceRule(slug: string): Promise<{ full: number; early?: Early }> {
  const prod = PRODUCTS[slug];
  const fallback = { full: prod.price, early: prod.early };
  try {
    const rows = await db(`settings?key=eq.${encodeURIComponent("price:" + slug)}&select=value&limit=1`);
    const v = rows?.[0]?.value;
    if (!v) return fallback;
    const int = (x: unknown) => (Number.isInteger(Number(x)) ? Number(x) : NaN);
    const full = int(v.full), early = int(v.early), slots = int(v.slots);
    if (!(full >= 1 && full <= 100000)) return fallback;
    const on = early >= 1 && early <= 100000 && slots >= 1 && !isNaN(Date.parse(v.since));
    return { full, early: on ? { price: early, slots, since: new Date(v.since).toISOString() } : undefined };
  } catch {
    return fallback;
  }
}

// এখনকার দাম: early-র জায়গা বাকি থাকলে early দাম, নইলে পুরো দাম
async function currentPrice(slug: string) {
  const { full, early: e } = await priceRule(slug);
  if (!e) return { price: full, full, early: null, left: 0 };
  const sold = await db(
    `orders?product=eq.${encodeURIComponent(slug)}&status=eq.paid&amount=eq.${e.price}` +
      `&paid_at=gte.${encodeURIComponent(e.since)}&select=id&limit=${e.slots}`,
  );
  const left = Math.max(0, e.slots - (sold?.length ?? 0));
  return { price: left > 0 ? e.price : full, full, early: e.price, left };
}

// আসল বিক্রি (টাকা দিয়ে, অফার-আনলক বাদ): মোট সংখ্যা আর শেষ ৩ দিনের কয়েকটা
const RECENT_HOURS = 72;
function countryOf(tz = "", contact = "") {
  const c = String(contact).replace(/\s/g, "");
  if (tz === "Asia/Kolkata" || tz === "Asia/Calcutta" || /^\+?91\d{10}$/.test(c)) return "in";
  if (tz === "Asia/Dhaka" || /^\+?880/.test(c)) return "bd";
  return tz || c ? "other" : "";
}
async function sales(slug: string) {
  const base = `orders?product=eq.${encodeURIComponent(slug)}&status=eq.paid&amount=gt.0`;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${base}&select=id`, {
    method: "HEAD",
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, Prefer: "count=exact", Range: "0-0" },
  });
  const sold = Number(res.headers.get("content-range")?.split("/")[1]) || 0;
  const since = new Date(Date.now() - RECENT_HOURS * 3600e3).toISOString();
  const rows = await db(`${base}&paid_at=gte.${encodeURIComponent(since)}&select=paid_at,tz,contact&order=paid_at.desc&limit=5`);
  const now = Date.now();
  const recent = (rows ?? []).map((r: any) => ({
    mins: Math.max(1, Math.round((now - Date.parse(r.paid_at)) / 60000)),
    country: countryOf(r.tz, r.contact),
  }));
  return { sold, recent };
}

// বাছা বইয়ের নম্বর (1 থেকে)। ভুল কিছু এলে null; না পাঠালে সব বই।
function cleanPicks(v: unknown, count: number): number[] | null {
  const all = Array.from({ length: count }, (_, i) => i + 1);
  if (v === undefined || v === null) return all;
  if (!Array.isArray(v) || !v.length || v.length > count) return null;
  const set = new Set(v);
  if (set.size !== v.length || !v.every((n) => Number.isInteger(n) && n >= 1 && n <= count)) return null;
  return all.filter((n) => set.has(n));
}

// কোন বইগুলো কেনা হয়েছে: order() বানানোর সময় Razorpay-র notes.books-এ রাখা থাকে (সার্ভার লেখে, ক্রেতা বদলাতে পারে না)
const picksMemo = new Map<string, number[]>();   // বাছা বই আর বদলায় না, তাই মনে রাখলেই চলে
async function orderPicks(o: any): Promise<number[]> {
  const count = PRODUCTS[o.product].books!.length;
  const all = cleanPicks(undefined, count)!;
  if (String(o.order_id).startsWith("cpa_")) return all;
  const known = picksMemo.get(o.order_id);
  if (known) return known;
  // Razorpay সাড়া না দিলে (বা বেশি অনুরোধে আটকালে) paid ক্রেতার ডাউনলোড যেন না আটকায়: তখন সব বই
  for (let i = 0; i < 2; i++) {
    const r = await rzp(`/orders/${encodeURIComponent(o.order_id)}`).catch(() => null);
    if (!r?.ok) continue;
    const raw = r.body.notes?.books;
    const picks = raw ? cleanPicks(String(raw).split(",").map(Number), count) ?? all : all;
    if (picksMemo.size > 2000) picksMemo.clear();
    picksMemo.set(o.order_id, picks);
    return picks;
  }
  console.error("order notes unavailable", o.order_id);
  return all;
}

async function signFile(file: string, download: string, seconds: number, token = "") {
  if (FILES_BASE && token) return `${FILES_BASE}/${file}?t=${token}`;
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/sign/products/${file}`, {
    method: "POST",
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ expiresIn: seconds }),
  });
  const s = await res.json().catch(() => ({}));
  const signed = s.signedURL ?? s.signedUrl;
  return res.ok && signed ? `${SUPABASE_URL}/storage/v1${signed}&download=${encodeURIComponent(download)}` : "";
}

// ফর্মের উত্তর: শুধু ছোট লেখা, সীমার মধ্যে। নাম আর WhatsApp না থাকলে null।
function cleanDetails(v: unknown): Record<string, string> | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const out: Record<string, string> = {};
  for (const [k, x] of Object.entries(v).slice(0, 30)) {
    const t = str(x, 600);
    if (t) out[k.slice(0, 40)] = t;
  }
  return out["নাম"] && /^[6-9]\d{9}$/.test(out["WhatsApp"] ?? "") ? out : null;
}

// ── কাজগুলো ───────────────────────────
async function price(b: any) {
  const slug = str(b.product, 40) || "thalar-hisab";
  if (!PRODUCTS[slug]) return [{ error: "unknown_product" }, 400] as const;
  const [p, s] = await Promise.all([currentPrice(slug), sales(slug).catch(() => ({ sold: 0, recent: [] }))]);
  return [{ ...p, ...s, addons: PRODUCTS[slug].addons, tiers: PRODUCTS[slug].tiers }, 200] as const;
}

async function order(b: any) {
  const slug = str(b.product, 40);
  const prod = PRODUCTS[slug];
  if (!prod || prod.closed) return [{ error: "unknown_product" }, 400] as const;
  let { price: amount } = await currentPrice(slug);
  const notes: Record<string, string> = { purpose: "shop", product: slug };
  if (prod.books) {
    notes.books = cleanPicks(undefined, prod.books.length)!.join(",");
  }
  let details: Record<string, unknown> | null = null;
  if (prod.addons) {
    const form = cleanDetails(b.details);
    const ids = Array.isArray(b.addons) ? [...new Set(b.addons)] : [];
    if (!form || !ids.every((id) => typeof id === "string" && Object.hasOwn(prod.addons!, id))) return [{ error: "bad_details" }, 400] as const;
    const chosen = (ids as string[]).map((id) => prod.addons![id]);
    const floors = form["এখন কত তলা"] ?? "";
    if (!Object.hasOwn(prod.tiers!, floors)) return [{ error: "bad_details" }, 400] as const;
    amount = prod.tiers![floors] + chosen.reduce((n, a) => n + a.price, 0);
    details = { form, addons: chosen };
    notes.addons = ids.join(",");
    // details ঘর না থাকলে টাকা নেওয়ার আগেই থামো, নইলে উত্তরগুলো হারিয়ে যাবে
    await db("orders?select=details&limit=1");
  }
  const { ok, body: o } = await rzp("/orders", {
    method: "POST",
    body: JSON.stringify({
      amount: amount * 100,
      currency: "INR",
      receipt: `${slug}_${Date.now()}`.slice(0, 40),
      notes,
    }),
  });
  if (!ok) return [{ error: o?.error?.description ?? "order_failed" }, 502] as const;
  const row = { order_id: o.id, product: slug, amount, token: newToken(), ...(details ? { details } : {}) };
  const tz = str(b.tz, 60);
  const mail = /^[^\s@<>",;]+@[^\s@<>",;]+\.[a-z]{2,}$/i.test(str(b.mail, 120)) ? str(b.mail, 120).toLowerCase() : "";
  try {
    await db("orders", { method: "POST", body: JSON.stringify({ ...row, ...(tz ? { tz } : {}), ...(mail ? { mail_to: mail } : {}) }) });
  } catch (e) {
    // schema.sql এখনো Run না হলে tz/mail_to ঘর নেই — ওগুলো ছাড়াই রাখো, বিক্রি যেন না আটকায়
    if (!tz && !mail) throw e;
    await db("orders", { method: "POST", body: JSON.stringify(row) });
  }
  return [{ order_id: o.id, amount: o.amount, key: KEY_ID, name: prod.name }, 200] as const;
}

async function verify(b: any) {
  const orderId = str(b.order_id), paymentId = str(b.payment_id), signature = str(b.signature, 200);
  if (!orderId || !paymentId || !signature) return [{ error: "missing" }, 400] as const;
  // Razorpay-র নিয়ম: HMAC_SHA256(order_id|payment_id, key_secret)
  if (!same(await hmacHex(KEY_SECRET, `${orderId}|${paymentId}`), signature)) return [{ error: "bad_signature" }, 401] as const;
  const o = await findOrder("order_id", orderId);
  if (!o) return [{ error: "no_order" }, 404] as const;
  const r = await settle(o, paymentId);
  if (r.error) return [{ error: r.error }, 409] as const;
  return [{ token: o.token }, 200] as const;
}

async function paidByToken(b: any) {
  const token = str(b.token, 80);
  if (!/^[0-9a-f]{48}$/.test(token)) return null;
  const o = await findOrder("token", token);
  return o && o.status === "paid" && PRODUCTS[o.product] ? o : null;
}

async function info(b: any) {
  const o = await paidByToken(b);
  if (!o) return [{ error: "not_found" }, 404] as const;
  const prod = PRODUCTS[o.product];
  if (prod.addons) {
    // ইনভয়েসের জন্য সব: টোকেন শুধু ক্রেতার কাছে থাকে
    const addons: Addon[] = o.details?.addons ?? [];
    return [{
      name: prod.name, service: true, amount: o.amount, order_id: o.order_id,
      invoice_no: `SL-${new Date(Date.parse(o.paid_at ?? o.created_at) + 5.5 * 3600e3).getUTCFullYear()}-${String(o.id).padStart(5, "0")}`,
      payment_id: o.payment_id ?? "", method: o.method ?? "", paid_at: o.paid_at ?? o.created_at,
      base: o.amount - addons.reduce((n, a) => n + a.price, 0), addons, form: o.details?.form ?? {},
    }, 200] as const;
  }
  const left = 999;   // সীমা নেই
  const free = o.method === SELF;   // অফার করে পেয়েছে, টাকা দেয়নি
  const can_mail = !free && MAIL_PRODUCTS.includes(o.product);
  // ইমেইলে গেছে কি না (পুরো ঠিকানা নয়: su•••@gmail.com)
  const mail = o.mail_status ? { status: o.mail_status, to: String(o.mail_to || o.email).replace(/^(.{1,2})[^@]*/, "$1•••") } : null;
  if (!prod.books) return [{ name: prod.name, left, mail, can_mail, free }, 200] as const;
  const picks = await orderPicks(o);
  return [{ name: prod.name, left, mail, can_mail, free, total: prod.books.length, books: picks.map((n) => ({ n, name: prod.books![n - 1].name })), bonus: prod.bonus?.name ?? "" }, 200] as const;
}

async function link(b: any) {
  const o = await paidByToken(b);
  if (!o) return [{ error: "not_found" }, 404] as const;
  const prod = PRODUCTS[o.product];
  if (prod.addons) return [{ error: "no_file" }, 400] as const;
  const left = 999;   // সীমা নেই; পুরোনো পাতার জন্য সংখ্যাটা রাখা
  // peek: পাতা খোলার সময় শুধু লিঙ্কটা আনা; ডাউনলোড চাপলে তবেই গোনা হয়
  const count = async () => b.peek === true || await db(`orders?id=eq.${o.id}`, { method: "PATCH", body: JSON.stringify({ downloads: o.downloads + 1 }) });
  if (prod.books) {
    const files = await Promise.all((await orderPicks(o)).map(async (n) => {
      const bk = prod.books![n - 1];
      return { n, name: bk.name, url: await signFile(bk.file, bk.file.split("/").pop()!, BOOK_LINK_SECONDS, o.token) };
    }));
    if (prod.bonus) {
      const bk = prod.bonus;
      files.push({ n: 0, name: bk.name, url: await signFile(bk.file, bk.file.split("/").pop()!, BOOK_LINK_SECONDS, o.token) });
    }
    if (files.some((f) => !f.url)) return [{ error: "file_missing" }, 500] as const;
    await count();
    return [{ files, left }, 200] as const;
  }
  const url = await signFile(prod.file, prod.download, LINK_SECONDS, o.token);
  if (!url) return [{ error: "file_missing" }, 500] as const;
  await count();
  return [{ url, left }, 200] as const;
}

// Worker sus-files প্রতিটা ডাউনলোডে জিজ্ঞেস করে: অর্ডার paid (refund নয়) আর ফাইলটা এই অর্ডারের কি না
async function check(b: any) {
  const o = await paidByToken(b);
  const file = str(b.file, 120);
  if (!o || !file) return [{ ok: false }, 404] as const;
  const prod = PRODUCTS[o.product];
  if (prod.addons) return [{ ok: false }, 404] as const;
  if (prod.books) {
    const mine = (await orderPicks(o)).map((n) => prod.books![n - 1].file);
    if (prod.bonus) mine.push(prod.bonus.file);
    return mine.includes(file) ? [{ ok: true, download: file.split("/").pop() }, 200] as const : [{ ok: false }, 404] as const;
  }
  return prod.file === file ? [{ ok: true, download: prod.download }, 200] as const : [{ ok: false }, 404] as const;
}

// ব্রাউজার বন্ধ হয়ে গেলে: Razorpay-র রসিদের payment ID + পেমেন্টে দেওয়া ইমেইল বা ফোন দিয়ে লিঙ্ক ফেরত
async function recover(b: any) {
  const paymentId = str(b.payment_id, 40), who = str(b.who, 120).toLowerCase();
  if (!/^pay_[A-Za-z0-9]{6,30}$/.test(paymentId) || !who) return [{ error: "missing" }, 400] as const;
  const { ok, body: p } = await rzp(`/payments/${encodeURIComponent(paymentId)}`);
  const match = ok && (
    (who.includes("@") && String(p.email ?? "").toLowerCase() === who) ||
    (digits(who).length === 10 && digits(p.contact) === digits(who))
  );
  if (!match || !p.order_id) return [{ error: "not_found" }, 404] as const;
  const o = await findOrder("order_id", p.order_id);
  if (!o) return [{ error: "not_found" }, 404] as const;
  const r = await settle(o, paymentId);
  if (r.error) return [{ error: r.error }, 409] as const;
  return [{ token: o.token }, 200] as const;
}

// ── ডাউনলোড না হলে: ক্রেতা নিজে যে ইমেইল লেখে, সেখানে পাঠানো ───────────────────────────
// কতবার পাঠানো হলো orders.details.mails-এ থাকে। mail_at মিলিয়ে লেখা হয়, তাই দু'বার চাপলেও একটাই যায়।
async function mailMe(b: any) {
  const o = await paidByToken(b);
  if (!o || !MAIL_PRODUCTS.includes(o.product)) return [{ error: "not_found" }, 404] as const;
  const to = str(b.to, 120).toLowerCase();
  if (!/^[^\s@<>",;]+@[^\s@<>",;]+\.[a-z]{2,}$/.test(to)) return [{ error: "bad_mail" }, 400] as const;
  const sent = Number(o.details?.mails) || 0;
  if (sent >= MAIL_MAX) return [{ error: "mail_limit" }, 429] as const;
  if (o.mail_at && Date.now() - Date.parse(o.mail_at) < 20000) return [{ error: "mail_wait" }, 429] as const;
  const lock = o.mail_at ? `mail_at=eq.${encodeURIComponent(o.mail_at)}` : "mail_at=is.null";
  const mine = await db(`orders?id=eq.${o.id}&${lock}`, {
    method: "PATCH",
    body: JSON.stringify({ mail_at: new Date().toISOString(), details: { ...(o.details ?? {}), mails: sent + 1 } }),
  });
  if (!mine?.length) return [{ error: "mail_wait" }, 429] as const;
  const r = await fetch(`${SUPABASE_URL}/functions/v1/mail-send`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-internal": SERVICE_KEY },
    body: JSON.stringify({ action: "resend", order_id: o.order_id, to }),
  }).catch(() => null);
  if (!r?.ok) {
    console.error("mail-send", r?.status, await r?.text().catch(() => ""));
    return [{ error: "mail_failed" }, 502] as const;
  }
  return [{ ok: true }, 200] as const;
}

// ── ফাইল না পেলে: UTR দিয়ে কেনা খোঁজা ───────────────────────────
// Razorpay-তে UTR দিয়ে সরাসরি খোঁজা যায় না, তাই ওই সময়ের পেমেন্টগুলো এনে acquirer_data.rrn মেলানো হয়।
// অনেক UTR-এর প্রথম সংখ্যা বছরের শেষ অঙ্ক, পরের তিনটে বছরের কততম দিন (6360… = ২০২৬-এর ৩৬০তম দিন); মিললে আগে সেই দিনটা দেখা হয়।
// সব ব্যাঙ্কে তারিখ থাকে না (6726…), তাই তারপর নতুন থেকে পুরোনোর দিকে ৩ দিন করে FIND_DAYS দিন।
const FIND_DAYS = 15;
type Pay = { id: string; ids: string[] };
const pageMemo = new Map<string, { at: number; rows: Pay[] }>();
async function payPage(from: number, to: number, skip: number): Promise<Pay[]> {
  const key = `${from}-${to}-${skip}`;
  const m = pageMemo.get(key);
  if (m && Date.now() - m.at < 300000) return m.rows;
  for (let i = 0; i < 3; i++) {
    if (i) await new Promise((r) => setTimeout(r, 600 * i));
    const r = await rzp(`/payments?from=${from}&to=${to}&count=100&skip=${skip}`).catch(() => null);
    if (!r?.ok) continue;
    const rows = (r.body.items ?? []).map((p: any) => ({
      id: p.id,
      ids: [p.acquirer_data?.rrn, p.acquirer_data?.upi_transaction_id, p.acquirer_data?.bank_transaction_id].filter(Boolean).map((x) => String(x).toUpperCase()),
    }));
    if (pageMemo.size > 400) pageMemo.clear();
    pageMemo.set(key, { at: Date.now(), rows });
    return rows;
  }
  throw new Error("razorpay list unavailable");
}
async function scan(from: number, to: number, utr: string) {
  for (let page = 0; page < 24; page += 4) {
    const got = await Promise.all([0, 1, 2, 3].map((i) => payPage(from, to, (page + i) * 100)));
    const hit = got.flat().find((p) => p.ids.includes(utr));
    if (hit) return hit.id;
    if (got.some((g) => g.length < 100)) return "";
  }
  return "";
}
async function payIdByUtr(utr: string) {
  const DAY = 86400, now = Math.ceil(Date.now() / 60000) * 60;
  const midnight = Math.floor(now / DAY) * DAY;   // পুরোনো দিনের সীমা না নড়লে পাতাগুলো মনে রাখা যায়
  const y = new Date().getUTCFullYear(), year = y - ((y % 10) - Number(utr[0]) + 10) % 10, day = Number(utr.slice(1, 4));
  const start = Date.UTC(year, 0, day) / 1000 - 5.5 * 3600;
  if (day >= 1 && day <= 366 && start < now && start > now - 200 * DAY) {
    const id = await scan(start - 6 * 3600, Math.min(now, start + DAY + 6 * 3600), utr);
    if (id) return id;
  }
  const first = await scan(midnight - 2 * DAY, now, utr);
  if (first) return first;
  for (let d = 2; d < FIND_DAYS; d += 3) {
    const id = await scan(midnight - (d + 3) * DAY, midnight - d * DAY, utr);
    if (id) return id;
  }
  return "";
}

// এক জায়গা থেকে বারবার আন্দাজে নম্বর বসানো আটকায়
const misses = new Map<string, number[]>();
async function find(b: any) {
  const raw = str(b.utr, 60).replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replace(/[\s-]/g, "");
  const isPay = /^pay_[A-Za-z0-9]{6,30}$/.test(raw);
  if (/^T\d{15,}$/i.test(raw)) return [{ error: "phonepe_id" }, 400] as const;
  if (!isPay && !/^\d{12}$/.test(raw)) return [{ error: "bad_utr" }, 400] as const;
  const old = (misses.get(b.ip) ?? []).filter((t) => Date.now() - t < 6e5);
  if (old.length >= 15) return [{ error: "too_many" }, 429] as const;
  const miss = () => {
    if (misses.size > 5000) misses.clear();
    misses.set(b.ip, [...old, Date.now()]);
    return [{ error: "utr_not_found" }, 404] as const;
  };
  const id = isPay ? raw : await payIdByUtr(raw);
  if (!id) return miss();
  const { ok, body: p } = await rzp(`/payments/${encodeURIComponent(id)}`);
  if (!ok || !p.order_id) return miss();
  const o = await findOrder("order_id", p.order_id);
  // কাজের অর্ডারে (বাড়ির প্ল্যান) নাম-ঠিকানা থাকে, তাই ওটা শুধু নম্বর দিয়ে খোলে না
  if (!o || !PRODUCTS[o.product] || PRODUCTS[o.product].addons) return miss();
  if (p.status === "refunded" || o.status === "refunded") return [{ error: "refunded" }, 409] as const;
  if (p.status === "failed") return [{ error: "pay_failed" }, 409] as const;
  const r = await settle(o, id);
  if (r.error) return [{ error: r.error }, 409] as const;
  return [{ token: o.token }, 200] as const;
}

// ── বাংলাদেশ: CPA অফার দিয়ে আনলক ───────────────────────────
// টাকা লাগে না, তাই Razorpay নেই; অর্ডারটা "created" থাকে যতক্ষণ না AdBlueMedia-র postback আসে।
async function cpaStart(b: any) {
  const slug = str(b.product, 40) || "thalar-hisab";
  if (!PRODUCTS[slug] || PRODUCTS[slug].addons) return [{ error: "unknown_product" }, 400] as const;
  const claim = "cpa_" + newToken().slice(0, 24);
  const tz = str(b.tz, 60);
  const self = b.self === true;
  if (self && (!SELF_PRODUCTS.includes(slug) || !tz || /^Asia\/(Kolkata|Calcutta)$/.test(tz))) return [{ error: "cpa_country" }, 409] as const;
  const row = { order_id: claim, product: slug, amount: 0, token: newToken(), method: self ? SELF : "cpa" };
  try {
    await db("orders", { method: "POST", body: JSON.stringify(tz ? { ...row, tz } : row) });
  } catch (e) {
    if (!tz) throw e;
    await db("orders", { method: "POST", body: JSON.stringify(row) });
  }
  return [self ? { claim, left: SELF_WAIT } : { claim }, 200] as const;
}

// ── ভারতের বাইরে: অফার → ১৫ মিনিট → স্ক্রিনশট (ব্রাউজারেই থাকে) → ডাউনলোড ──
// এখানে postback শুধু লিখে রাখে (admin-এ দেখা যায়), খোলে সময় পেরোলে।
const SELF = "cpa self";
const SELF_WAIT = 15 * 60;
const SELF_PRODUCTS = ["takar-khata", "dujoner-khata", "kouto-bhora-songsar"];
async function selfOrder(b: any) {
  const claim = str(b.claim, 40);
  const o = /^cpa_[0-9a-f]{24}$/.test(claim) ? await findOrder("order_id", claim) : null;
  return o && o.method === SELF ? o : null;
}
const selfLeft = (o: any) => Math.max(0, Math.ceil(SELF_WAIT - (Date.now() - Date.parse(o.created_at)) / 1000));

async function cpaState(b: any) {
  const o = await selfOrder(b);
  if (!o) return [{ error: "not_found" }, 404] as const;
  const done = String(o.error || "").replace(/^অফার: /, "").split(" + ").map((x) => x.replace(/ \$[\d.]+$/, "")).filter(Boolean);
  return [{ left: selfLeft(o), done }, 200] as const;
}

async function cpaOpen(b: any) {
  const o = await selfOrder(b);
  if (!o) return [{ error: "not_found" }, 404] as const;
  if (o.status !== "paid") {
    if (o.status !== "created") return [{ error: "not_found" }, 404] as const;
    if (selfLeft(o) > 0) return [{ error: "wait", left: selfLeft(o) }, 409] as const;
    await db(`orders?id=eq.${o.id}`, { method: "PATCH", body: JSON.stringify({ status: "paid", paid_at: new Date().toISOString() }) });
  }
  return [{ token: o.token }, 200] as const;
}

async function cpaCheck(b: any) {
  const claim = str(b.claim, 40);
  if (!/^cpa_[0-9a-f]{24}$/.test(claim)) return [{ error: "missing" }, 400] as const;
  const o = await findOrder("order_id", claim);
  if (!o) return [{ error: "not_found" }, 404] as const;
  if (o.status === "paid") return [{ token: o.token }, 200] as const;
  if (o.status === "failed") return [{ error: "cpa_country" }, 409] as const;
  return [{ pending: true }, 200] as const;
}

const ACTIONS: Record<string, (b: any) => Promise<readonly [unknown, number]>> = {
  price, order, verify, info, link, check, recover, mail: mailMe, find, cpa_start: cpaStart, cpa_check: cpaCheck, cpa_state: cpaState, cpa_open: cpaOpen,
};

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  const cors = {
    "Access-Control-Allow-Origin": allowed(origin) ? origin : "https://suslessons.in",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
  const reply = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "POST only" }, 405);
  if (!allowed(origin)) return reply({ error: "origin not allowed" }, 403);
  if (!KEY_ID || !KEY_SECRET || !SUPABASE_URL || !SERVICE_KEY) return reply({ error: "secrets not set" }, 500);

  const b = await req.json().catch(() => ({}));
  const fn = ACTIONS[String(b?.action)];
  if (!fn) return reply({ error: "unknown action" }, 400);
  b.ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  try {
    const [body, status] = await fn(b);
    return reply(body, status);
  } catch (e) {
    console.error(e);
    return reply({ error: "server" }, 500);
  }
});
