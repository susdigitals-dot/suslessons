// বিক্রি — Razorpay পপআপ খোলে, পেমেন্টের পর supabase/functions/shop দিয়ে যাচাই করে thanks.html-এ পাঠায়।
// পাতায় যেকোনো <a data-buy="thalar-hisab"> চাপলেই কাজ করে (পরে তৈরি হওয়া বোতামেও)।
import { CONFIG } from "./config.js";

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
export async function loadPrice(product) {
  try { applyPrice(await shopCall("price", { product })); } catch {}
}
const priced = document.querySelector("[data-live-product]");
if (priced) loadPrice(priced.dataset.liveProduct);

let busy = false;
export async function buy(product) {
  if (busy) return;
  busy = true;
  say("পেমেন্ট খুলছে…", true);
  let order;
  try {
    let tz = "";
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch {}
    [order] = await Promise.all([shopCall("order", { product, tz }), loadCheckout()]);
  } catch {
    busy = false;
    say("পেমেন্ট এখন খোলা গেলো না। একটু পরে আবার চেষ্টা করুন।");
    return;
  }
  note.style.opacity = "0";
  // দাম এর মধ্যে বদলে গিয়ে থাকলে পাতাতেও ঠিক দামটা দেখাও (পেমেন্ট পপআপেও এটাই থাকে)
  loadPrice(product);
  const rzp = new window.Razorpay({
    key: order.key || CONFIG.razorpayKey,
    order_id: order.order_id,
    amount: order.amount,
    currency: "INR",
    name: "sus.lessons",
    description: `${order.name} · ডিজিটাল PDF বান্ডেল`,
    image: `${CONFIG.siteUrl}/assets/brand/avatar.jpg`,
    notes: { purpose: "shop", product },
    theme: { color: "#3e2228" },
    modal: { ondismiss: () => (busy = false) },
    handler: async (r) => {
      say("পেমেন্ট হয়েছে। ডাউনলোড তৈরি হচ্ছে…", true);
      try {
        const { token } = await shopCall("verify", {
          order_id: r.razorpay_order_id,
          payment_id: r.razorpay_payment_id,
          signature: r.razorpay_signature,
        });
        rememberToken(token, order.name);
        location.href = `thanks.html?t=${token}`;
      } catch {
        // টাকা কেটেছে কিন্তু যাচাই আটকে গেছে: payment ID নিয়ে thanks পাতায়, সেখান থেকে লিঙ্ক ফেরত পাওয়া যায়
        location.href = `thanks.html?p=${encodeURIComponent(r.razorpay_payment_id || "")}`;
      }
    },
  });
  rzp.on("payment.failed", () => say("পেমেন্ট হলো না। আবার চেষ্টা করুন, টাকা কাটলে ব্যাংক ফেরত দেবে।"));
  rzp.open();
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
  buy(a.dataset.buy);
});
