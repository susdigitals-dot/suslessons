// বিক্রি — Razorpay পপআপ খোলে, পেমেন্টের পর supabase/functions/shop দিয়ে যাচাই করে thanks.html-এ পাঠায়।
// পাতায় যেকোনো <a data-buy="thalar-hisab"> চাপলেই কাজ করে (পরে তৈরি হওয়া বোতামেও)।
import { CONFIG } from "./config.js?v=202612261137";

const FN = `${CONFIG.supabaseUrl}/functions/v1/shop`;

export async function shopCall(action, data = {}) {
  const res = await fetch(FN, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: CONFIG.supabaseAnonKey, Authorization: `Bearer ${CONFIG.supabaseAnonKey}` },
    body: JSON.stringify({ action, ...data }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(body.error || "error"), { code: body.error || "error" });
  return body;
}

// কেনা জিনিসের চাবি এই ব্রাউজারে রেখে দেওয়া, যাতে thanks.html পরে খুললেও পাওয়া যায়
export function rememberToken(token, name) {
  try {
    const all = JSON.parse(localStorage.getItem("sl_purchases") || "[]").filter((x) => x.token !== token);
    all.unshift({ token, name, at: Date.now() });
    localStorage.setItem("sl_purchases", JSON.stringify(all.slice(0, 10)));
  } catch {}
}

// ── ছোট বার্তা (পাতার ওপর) ───────────────────────────
let note;
function say(text, sticky = false) {
  if (!note) {
    note = document.createElement("div");
    note.setAttribute("role", "status");
    note.style.cssText = "position:fixed;left:50%;top:22px;transform:translateX(-50%);z-index:100;background:#2a1a1d;color:#fff;padding:12px 20px;border-radius:14px;font:600 16px/1.4 'Anek Bangla',sans-serif;box-shadow:0 14px 30px -10px rgba(0,0,0,.5);max-width:calc(100% - 32px);text-align:center;transition:opacity .25s";
    document.body.appendChild(note);
  }
  note.textContent = text;
  note.style.opacity = "1";
  clearTimeout(note._t);
  if (!sticky) note._t = setTimeout(() => (note.style.opacity = "0"), 3800);
}

function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((ok, fail) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = ok;
    s.onerror = fail;
    document.head.appendChild(s);
  });
}

// ── এখনকার দাম পাতায় বসানো ───────────────────────────
// [data-price] → ₹দাম, [data-save] → কতো % কম, [data-perday] → রোজ কতো টাকা, #earlyNote → "আর মাত্র N জন"
// পাতায় শুধু দেখানো হয়; আসল দাম shop function নিজে কষে।
const bnNum = (n) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]);
export function applyPrice(p, worth = 2000) {
  if (!p || !p.price) return;
  document.querySelectorAll("[data-price]").forEach((el) => (el.textContent = `₹${p.price}`));
  document.querySelectorAll("[data-save]").forEach((el) => (el.textContent = `${bnNum(Math.round((1 - p.price / worth) * 100))}% কম`));
  document.querySelectorAll("[data-perday]").forEach((el) => (el.textContent = `রোজ ${bnNum(Math.round(p.price / 30))} টাকার মতো`));
  const note = document.getElementById("earlyNote");
  if (note) {
    if (p.left > 0 && p.early) {
      note.innerHTML = `<b>₹${p.early}-এ আর মাত্র ${bnNum(p.left)} জন পাবেন।</b> তারপর দাম ₹${p.full}।`;
      note.hidden = false;
    } else note.hidden = true;
  }
}
// [data-left] → নিচের বারে "আর মাত্র N জন ₹179-এ" (অফার না থাকলে লুকোনো)
// [data-sold] → "এখন পর্যন্ত N জন কিনেছেন" (আসল সংখ্যা; SOLD_MIN-এর কম হলে দেখায় না)
const SOLD_MIN = 10;
function applySocial(p) {
  document.querySelectorAll("[data-left]").forEach((el) => {
    el.hidden = !(p.left > 0 && p.early);
    if (!el.hidden) el.textContent = `আর মাত্র ${bnNum(p.left)} জন ₹${p.early}-এ`;
  });
  document.querySelectorAll("[data-sold]").forEach((el) => {
    el.hidden = !(p.sold >= SOLD_MIN);
    if (!el.hidden) el.querySelector("b").textContent = `${bnNum(p.sold)} জন`;
  });
  if (document.body.dataset.social === "on") recentPopups(p.recent || []);
}

// আসল বিক্রির ছোট খবর (শেষ ৩ দিনের, সার্ভার থেকে): "ভারত থেকে একজন কিনেছেন · ২ ঘণ্টা আগে"
// কোনো নাম/শহর বানানো হয় না; বিক্রি না থাকলে কিছুই দেখায় না।
const PLACE = { in: "ভারত থেকে", bd: "বাংলাদেশ থেকে", other: "বিদেশ থেকে", "": "" };
function ago(m) {
  if (m < 60) return `${bnNum(m)} মিনিট আগে`;
  if (m < 1440) return `${bnNum(Math.round(m / 60))} ঘণ্টা আগে`;
  return `${bnNum(Math.round(m / 1440))} দিন আগে`;
}
let popStarted = false;
function recentPopups(list) {
  if (popStarted || !list.length) return;
  try { if (sessionStorage.getItem("sl_pop_off") === "1") return; } catch {}
  popStarted = true;
  const t0 = Date.now();
  const el = document.createElement("div");
  el.className = "sale-pop";
  el.setAttribute("role", "status");
  el.innerHTML = `<span class="sp-dot"></span><div class="sp-t"></div><button type="button" aria-label="বন্ধ করুন">×</button>`;
  document.body.appendChild(el);
  let i = 0, timer;
  el.querySelector("button").onclick = () => {
    el.classList.remove("on");
    clearTimeout(timer);
    try { sessionStorage.setItem("sl_pop_off", "1"); } catch {}
  };
  const show = () => {
    if (i >= list.length) return;
    const r = list[i++];
    const mins = r.mins + Math.round((Date.now() - t0) / 60000);
    el.querySelector(".sp-t").innerHTML = `<b>${PLACE[r.country] ?? ""} একজন থালার হিসেব কিনেছেন</b><small>${ago(mins)} · যাচাই করা পেমেন্ট</small>`;
    el.classList.add("on");
    timer = setTimeout(() => {
      el.classList.remove("on");
      timer = setTimeout(show, 18000);
    }, 6000);
  };
  timer = setTimeout(show, 9000);
}

export async function loadPrice(product) {
  try {
    const p = await shopCall("price", { product });
    applyPrice(p);
    applySocial(p);
  } catch {}
}
const priced = document.querySelector("[data-live-product]");
if (priced) loadPrice(priced.dataset.liveProduct);

// ── কেনার আগে ইমেইল ───────────────────────────
const TYPO = {
  "gmail.com": /^(g[amil]{3,5}\.(com|con|cim|vom|comm|co|cm|om|in)|gmail|gmailcom|gmail\.c)$/,
  "yahoo.com": /^(yaho+\.(con|cim|vom|comm|cm|co)|yaho\.com|yahoo)$/,
};
// ফেরত: { mail, fixed } ; mail খালি = ভুল ; fixed = চেনা বানান-ভুল ঠিক করা হয়েছে, লোককে দেখিয়ে নিতে হবে
export function cleanMail(v) {
  let m = String(v).replace(/\s/g, "").replace(/,/g, ".").replace(/\.+$/, "").toLowerCase();
  const before = m;
  if (/^[a-z0-9._+-]{4,}$/.test(m) && !m.includes("@")) m = m.replace(/\.?gmail\.?com$/, "") + "@gmail.com";
  let [name, host] = m.split("@");
  for (const [good, bad] of Object.entries(TYPO)) if (host && host !== good && bad.test(host)) host = good;
  m = `${name}@${host}`;
  const ok = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(m);
  return { mail: ok ? m : "", fixed: ok && m !== before };
}
// ফেরত: ইমেইল, বা বন্ধ করলে null
function askMail() {
  return new Promise((done) => {
    let old = "";
    try { old = localStorage.getItem("sl_mail") || ""; } catch {}
    const d = document.createElement("dialog");
    d.setAttribute("aria-labelledby", "mailT");
    d.innerHTML = `<style>
      .mail-ask{border:0;border-radius:24px;padding:26px 22px 22px;width:min(420px,calc(100% - 32px));box-sizing:border-box;background:#fffdf8;color:#2a1a1d;font:500 18px/1.5 'Anek Bangla',sans-serif;box-shadow:0 30px 60px -20px rgba(0,0,0,.6)}
      .mail-ask::backdrop{background:rgba(42,26,29,.72)}
      .mail-ask *{box-sizing:border-box}
      .mail-ask h2{margin:0 36px 6px 0;font:700 25px/1.3 'Anek Bangla',sans-serif;color:#3e2228}
      .mail-ask p{margin:0 0 16px;font-size:17px;color:#5d4d47}
      .mail-ask label{display:block;font-weight:600;font-size:16px;margin-bottom:6px;color:#2a1a1d}
      .mail-ask .n{display:flex;align-items:center;border:2px solid #178048;border-radius:14px;background:#fff;overflow:hidden}
      .mail-ask input{flex:1;min-width:0;border:0;outline:0;background:none;font:600 19px/1.2 'Anek Bangla',sans-serif;padding:16px 14px;color:#2a1a1d}
      .mail-ask .n:focus-within{box-shadow:0 0 0 3px rgba(23,128,72,.25)}
      .mail-ask .e{margin:10px 0 0;background:#fbe9e6;color:#a52a23;border-radius:12px;padding:9px 14px;font-size:16px}
      .mail-ask .go{width:100%;margin-top:16px;border:0;border-radius:14px;padding:17px;background:#b8322a;color:#fff;font:700 20px/1.2 'Anek Bangla',sans-serif;cursor:pointer}
      .mail-ask .x{position:absolute;right:12px;top:12px;width:44px;height:44px;border:0;background:none;font-size:28px;line-height:1;color:#6f5f58;cursor:pointer}
      .mail-ask [hidden]{display:none}
    </style>
    <form novalidate>
      <button type="button" class="x" aria-label="বন্ধ করো">×</button>
      <h2 id="mailT">কোন ইমেইলে পাঠাব?</h2>
      <p>পেমেন্ট হলেই এই ইমেইলে নিজে থেকে চলে যাবে।</p>
      <label for="mailN">তোমার ইমেইল</label>
      <div class="n"><input id="mailN" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" maxlength="120" placeholder="tomar.naam@gmail.com" aria-describedby="mailE"></div>
      <p class="e" id="mailE" role="alert" hidden></p>
      <button class="go">পেমেন্টে যাও →</button>
    </form>`;
    d.className = "mail-ask";
    document.body.appendChild(d);
    const input = d.querySelector("input"), err = d.querySelector(".e");
    input.value = old;
    input.oninput = () => (err.hidden = true);
    let result = null;
    d.querySelector(".x").onclick = () => d.close();
    d.onclose = () => { d.remove(); done(result); };
    d.querySelector("form").onsubmit = (e) => {
      e.preventDefault();
      const { mail, fixed } = cleanMail(input.value);
      if (!mail || fixed) {
        if (fixed) input.value = mail;
        err.textContent = fixed ? "ঠিকানাটা এমন হবে কি? ঠিক থাকলে আবার চাপো, না হলে বদলে নাও।" : "ইমেইলটা মিলিয়ে নাও। এমন হবে: naam@gmail.com";
        err.hidden = false; input.focus(); return;
      }
      result = mail;
      try { localStorage.setItem("sl_mail", mail); } catch {}
      d.close();
    };
    d.showModal();
    input.focus();
  });
}

// opt (কাজের অর্ডারে, যেমন barir-plan): { data: order-এর সঙ্গে পাঠানো তথ্য, description, prefill, page: পেমেন্টের পরের পাতা }
// পেমেন্টের পপআপ খুললে true, না খুললে false ফেরত দেয়
let busy = false;
export async function buy(product, opt = {}) {
  if (busy) return true;
  busy = true;
  let mail = "";
  if (CONFIG.mailProducts.includes(product) && !opt.data && window.HTMLDialogElement) {
    mail = await askMail();
    if (!mail) { busy = false; return false; }
  }
  say("পেমেন্ট খুলছে…", true);
  let order;
  try {
    let tz = "";
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch {}
    [order] = await Promise.all([shopCall("order", { product, tz, ...(mail ? { mail } : {}), ...opt.data }), loadCheckout()]);
  } catch {
    busy = false;
    say("পেমেন্ট এখন খোলা গেলো না। একটু পরে আবার চেষ্টা করুন।");
    return false;
  }
  note.style.opacity = "0";
  // দাম এর মধ্যে বদলে গিয়ে থাকলে পাতাতেও ঠিক দামটা দেখাও (পেমেন্ট পপআপেও এটাই থাকে)
  if (!opt.data) loadPrice(product);
  const page = opt.page || "thanks.html";
  const rzp = new window.Razorpay({
    key: order.key || CONFIG.razorpayKey,
    order_id: order.order_id,
    amount: order.amount,
    currency: "INR",
    name: "sus.lessons",
    description: opt.description || `${order.name} · ডিজিটাল PDF বান্ডেল`,
    ...(opt.prefill || mail ? { prefill: opt.prefill || { email: mail } } : {}),
    image: `${CONFIG.siteUrl}/assets/brand/avatar.jpg`,
    notes: { purpose: "shop", product },
    theme: { color: "#3e2228" },
    modal: { ondismiss: () => (busy = false) },
    handler: async (r) => {
      say(opt.page ? "পেমেন্ট হয়েছে। অর্ডার জমা হচ্ছে…" : "পেমেন্ট হয়েছে। ডাউনলোড তৈরি হচ্ছে…", true);
      try {
        const { token } = await shopCall("verify", {
          order_id: r.razorpay_order_id,
          payment_id: r.razorpay_payment_id,
          signature: r.razorpay_signature,
        });
        if (!opt.page) rememberToken(token, order.name);
        location.href = `${page}?t=${token}`;
      } catch {
        // টাকা কেটেছে কিন্তু যাচাই আটকে গেছে: payment ID নিয়ে thanks পাতায়, সেখান থেকে লিঙ্ক ফেরত পাওয়া যায়
        location.href = `${page}?p=${encodeURIComponent(r.razorpay_payment_id || "")}`;
      }
    },
  });
  rzp.on("payment.failed", () => say("পেমেন্ট হলো না। আবার চেষ্টা করুন, টাকা কাটলে ব্যাংক ফেরত দেবে।"));
  rzp.open();
  return true;
}

// বাংলাদেশ থেকে Razorpay (INR) কাজ করে না — তাদের "কিনুন" চাপলে অফার দিয়ে ফ্রি আনলকের পাতা
const BD_PAGE = { "thalar-hisab": "thalar-hisab-bd.html" };
// টেস্ট: ?bd=1 দিয়ে খুললে ভারত থেকেও বাংলাদেশের মতো দেখায় (এই ট্যাবে যতক্ষণ খোলা)
try { if (/[?&]bd=1\b/.test(location.search)) sessionStorage.setItem("sl_force_bd", "1"); } catch {}
export function inBangladesh() {
  try { if (sessionStorage.getItem("sl_force_bd") === "1") return true; } catch {}
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone === "Asia/Dhaka"; } catch { return false; }
}

document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-buy]");
  if (!a || !a.dataset.buy) return;
  e.preventDefault();
  if (inBangladesh() && BD_PAGE[a.dataset.buy]) return void (location.href = BD_PAGE[a.dataset.buy]);
  // যে জিনিসের বাংলাদেশের পাতা নেই: পেমেন্ট খুলে আটকে যাওয়ার বদলে আগে বলে দাও
  if (inBangladesh()) return void say("বাংলাদেশ থেকে এখনও এটা কেনা যাচ্ছে না। ভারতীয় পেমেন্ট লাগে।");
  buy(a.dataset.buy);
});
