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

async function allowed(token, file, ctx) {
  const cache = caches.default;
  const key = new Request(`https://check.sus-files/${encodeURIComponent(token)}/${encodeURIComponent(file)}`);
  const hit = await cache.match(key);
  if (hit) return hit.json();
  const res = await fetch(SHOP, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: ANON, Authorization: `Bearer ${ANON}`, Origin: "https://suslessons.in" },
    body: JSON.stringify({ action: "check", token, file }),
  });
  if (!res.ok) return null;
  const body = await res.json().catch(() => null);
  if (!body || !body.ok) return null;
  ctx.waitUntil(cache.put(key, new Response(JSON.stringify(body), { headers: { "Cache-Control": `max-age=${OK_SECONDS}` } })));
  return body;
}

const page = (status, text) =>
  new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="font:18px/1.5 sans-serif;padding:24px;max-width:520px;margin:auto"><p>${text}</p><p><a href="https://suslessons.in/thanks.html">ডাউনলোডের পাতায় ফিরে যান</a></p>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });

export default {
  async fetch(req, env, ctx) {
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("GET only", { status: 405 });
    const url = new URL(req.url);
    const file = decodeURIComponent(url.pathname.slice(1));
    const token = url.searchParams.get("t") || "";
    if (!/^[0-9a-f]{48}$/.test(token) || !/^[a-z0-9-]+\/[A-Za-z0-9_.-]+$/.test(file)) return page(404, "লিংকটা ঠিক নেই।");

    const ok = await allowed(token, file, ctx);
    if (!ok) return page(403, "এই লিংকে ফাইলটা পাওয়া গেল না। ডাউনলোডের পাতা থেকে আবার Download চাপুন।");

    const obj = await env.FILES.get(file, { range: req.headers, onlyIf: req.headers });
    if (!obj) return page(404, "ফাইলটা পাওয়া যায়নি। WhatsApp +91 8016215407-এ জানান।");

    const h = new Headers();
    obj.writeHttpMetadata(h);
    h.set("etag", obj.httpEtag);
    h.set("Accept-Ranges", "bytes");
    h.set("Cache-Control", "private, max-age=3600");
    const name = ok.download || file.split("/").pop();
    h.set("Content-Disposition", `attachment; filename="${name}"`);
    if (!h.get("Content-Type")) h.set("Content-Type", name.endsWith(".zip") ? "application/zip" : "application/pdf");

    if (!("body" in obj)) return new Response(null, { status: 304, headers: h });   // onlyIf মিলেছে
    let status = 200;
    if (obj.range && req.headers.get("range")) {
      const r = obj.range, start = r.offset ?? 0, len = r.length ?? obj.size - start;
      h.set("Content-Range", `bytes ${start}-${start + len - 1}/${obj.size}`);
      h.set("Content-Length", String(len));
      status = 206;
    } else h.set("Content-Length", String(obj.size));
    return new Response(req.method === "HEAD" ? null : obj.body, { status, headers: h });
  },
};
