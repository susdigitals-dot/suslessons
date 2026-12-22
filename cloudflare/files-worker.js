// sus-files: কেনা PDF/ZIP নামানোর Cloudflare Worker (R2 bucket "sus-products", binding নাম FILES)।
// Supabase Storage-এর বদলে এখান থেকে ফাইল যায়, কারণ R2-তে ডাউনলোডের (egress) কোনো খরচ নেই।
//
// লিংক: https://<worker>/<file>?t=<order token>   (shop function-এর link action এটা বানায়)
// প্রতিটা অনুরোধে shop function-কে জিজ্ঞেস করা হয় (action "check"): অর্ডারটা paid কি না, আর এই ফাইলটা
// সেই অর্ডারে আছে কি না। refund হলে check ব্যর্থ হয়, ডাউনলোডও বন্ধ। কোনো গোপন চাবি লাগে না:
// এখানে শুধু anon key, যেটা সাইটের config.js-এও খোলা আছে।
// ঠিক উত্তর ১০ মিনিট cache-এ থাকে, যাতে PDF-এর Range অনুরোধগুলো বারবার function না ডাকে।

const SHOP = "https://lfvkfogsbdtrngjohlhl.supabase.co/functions/v1/shop";
const ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imxmdmtmb2dzYmR0cm5nam9obGhsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM2MjEzNTEsImV4cCI6MjEwOTE5NzM1MX0.o358ZkWgaQXNT-J5IH2awDOKjDjOnwMprGdBLzsSkAk";
const OK_SECONDS = 600;

const memo = new Map();   // একই Worker-এর ভেতরে; Cache API কাজ না করলেও বারবার জিজ্ঞেস করতে হয় না

// ফেরত: { ok, download } | null (অর্ডার নেই/refund) ; shop সাময়িক না পাওয়া গেলে throw
async function allowed(token, file, ctx) {
  const id = `${token}/${file}`;
  const m = memo.get(id);
  if (m && m.until > Date.now()) return m.body;
  const cache = caches.default;
  const key = new Request(`https://check.sus-files/${encodeURIComponent(token)}/${encodeURIComponent(file)}`);
  const hit = await cache.match(key).catch(() => null);
  if (hit) return hit.json();
  for (let i = 0; i < 3; i++) {
    if (i) await new Promise((r) => setTimeout(r, 400 * i));
    let res;
    try {
      res = await fetch(SHOP, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: ANON, Authorization: `Bearer ${ANON}`, Origin: "https://suslessons.in" },
        body: JSON.stringify({ action: "check", token, file }),
      });
    } catch { continue; }
    if (res.status === 404) return null;
    const body = res.ok ? await res.json().catch(() => null) : null;
    if (!body || !body.ok) continue;
    if (memo.size > 2000) memo.clear();
    memo.set(id, { body, until: Date.now() + OK_SECONDS * 1000 });
    ctx.waitUntil(cache.put(key, new Response(JSON.stringify(body), { headers: { "Cache-Control": `max-age=${OK_SECONDS}` } })).catch(() => {}));
    return body;
  }
  throw new Error("shop unavailable");
}

// "bytes=a-b" / "bytes=a-" / "bytes=-n" → { offset, length } ; Range নেই বা বোঝা গেল না → null ; সীমার বাইরে → "bad"
function parseRange(h, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec((h || "").trim());
  if (!m || (!m[1] && !m[2])) return null;
  let start, end = size - 1;
  if (m[1]) { start = Number(m[1]); if (m[2]) end = Math.min(end, Number(m[2])); }
  else start = Math.max(0, size - Number(m[2]));
  return start >= size || end < start ? "bad" : { offset: start, length: end - start + 1 };
}

// thanks.html টুকরো টুকরো করে ফাইল আনে, তাই CORS লাগে
const cors = (req) => {
  const o = req.headers.get("origin") || "";
  const ok = /^https:\/\/(www\.)?suslessons\.in$/.test(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
  return { "Access-Control-Allow-Origin": ok ? o : "https://suslessons.in", "Access-Control-Expose-Headers": "Content-Range, Content-Length, ETag", Vary: "Origin" };
};

const page = (status, text) =>
  new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="font:18px/1.5 sans-serif;padding:24px;max-width:520px;margin:auto"><p>${text}</p><p><a href="https://suslessons.in/thanks.html">ডাউনলোডের পাতায় ফিরে যান</a></p>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });

async function serve(req, env, ctx) {
  const url = new URL(req.url);
  let file = "";
  try { file = decodeURIComponent(url.pathname.slice(1)); } catch {}
  const token = url.searchParams.get("t") || "";
  if (!/^[0-9a-f]{48}$/.test(token) || !/^[a-z0-9-]+\/[A-Za-z0-9_.-]+$/.test(file)) return page(404, "লিংকটা ঠিক নেই।");

  let ok;
  try { ok = await allowed(token, file, ctx); }
  catch {
    const r = page(503, "এই মুহূর্তে ফাইলটা আনা গেল না। এক মিনিট পরে আবার চেষ্টা করুন।");
    r.headers.set("Retry-After", "10");
    return r;
  }
  if (!ok) return page(403, "এই লিংকে ফাইলটা পাওয়া গেল না। ডাউনলোডের পাতা থেকে আবার Download চাপুন।");

  const meta = await env.FILES.head(file);
  if (!meta) return page(404, "ফাইলটা পাওয়া যায়নি। WhatsApp +91 8016215407-এ জানান।");

  const h = new Headers();
  meta.writeHttpMetadata(h);
  h.set("etag", meta.httpEtag);
  h.set("Accept-Ranges", "bytes");
  h.set("Cache-Control", "private, max-age=3600, no-transform");
  const name = ok.download || file.split("/").pop();
  h.set("Content-Disposition", `attachment; filename="${name}"`);
  if (!h.get("Content-Type")) h.set("Content-Type", name.endsWith(".zip") ? "application/zip" : "application/pdf");

  if (req.headers.get("if-none-match") === meta.httpEtag) return new Response(null, { status: 304, headers: h });

  // If-Range না মিললে (ফাইল বদলে গেছে) পুরো ফাইল পাঠাতে হয়
  const ifRange = req.headers.get("if-range");
  const range = ifRange && ifRange !== meta.httpEtag ? null : parseRange(req.headers.get("range"), meta.size);
  if (range === "bad") {
    h.set("Content-Range", `bytes */${meta.size}`);
    return new Response(null, { status: 416, headers: h });
  }
  h.set("Content-Length", String(range ? range.length : meta.size));
  if (range) h.set("Content-Range", `bytes ${range.offset}-${range.offset + range.length - 1}/${meta.size}`);
  const status = range ? 206 : 200;
  if (req.method === "HEAD") return new Response(null, { status, headers: h });
  const obj = await env.FILES.get(file, range ? { range } : undefined);
  if (!obj) return page(404, "ফাইলটা পাওয়া যায়নি। WhatsApp +91 8016215407-এ জানান।");
  return new Response(obj.body, { status, headers: h });
}

export default {
  async fetch(req, env, ctx) {
    if (req.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: { ...cors(req), "Access-Control-Allow-Methods": "GET, HEAD", "Access-Control-Allow-Headers": "Range", "Access-Control-Max-Age": "86400" } });
    }
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("GET only", { status: 405 });
    let res;
    try { res = await serve(req, env, ctx); }
    catch (e) { console.error(e); res = page(503, "এই মুহূর্তে ফাইলটা আনা গেল না। এক মিনিট পরে আবার চেষ্টা করুন।"); }
    for (const [k, v] of Object.entries(cors(req))) res.headers.set(k, v);
    return res;
  },
};
