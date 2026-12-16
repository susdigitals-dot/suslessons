// বিক্রি — Razorpay পপআপ খোলে, পেমেন্টের পর supabase/functions/shop দিয়ে যাচাই করে thanks.html-এ পাঠায়।
// পাতায় যেকোনো <a data-buy="thalar-hisab"> চাপলেই কাজ করে (পরে তৈরি হওয়া বোতামেও)।
import { CONFIG } from "./config.js?v=202612161242";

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
// [data-picks="takar-khata"] data-off="10" → বই বাছার বাক্স: টিক তুললে প্রতিটায় ₹১০ কম।
// পাতায় শুধু দেখানো হয়; আসল দাম shop function নিজে কষে।
const pickBox = document.querySelector("[data-picks]");
const picksOf = () => [...pickBox.querySelectorAll("input[data-pick]")].filter((x) => x.checked).map((x) => Number(x.dataset.pick));
let fullPrice = Number(pickBox?.dataset.full) || 0;
function paintPicks(changed) {
  if (!pickBox) return;
  const all = [...pickBox.querySelectorAll("input[data-pick]")];
  if (changed && !picksOf().length) {
    changed.checked = true;
    say("অন্তত একটা বই রাখতে হবে।");
  }
  const on = picksOf().length, cut = (all.length - on) * Number(pickBox.dataset.off);
  document.querySelectorAll("[data-price]").forEach((el) => (el.textContent = `₹${fullPrice - cut}`));
  document.querySelectorAll("[data-pickcount]").forEach((el) => (el.textContent = `${bnNum(on)}টা বই`));
  document.querySelectorAll("[data-cut]").forEach((el) => {
    el.hidden = !cut;
    el.textContent = `${bnNum(all.length - on)}টা বাদ, ₹${bnNum(cut)} কম`;
  });
  const keep = pickBox.querySelector("[data-all]");
  if (keep) keep.textContent = `আটটাই রাখো, ₹${bnNum(fullPrice)}`;
  const nudge = pickBox.querySelector("[data-nudge]");
  if (!nudge) return;
  const off = all.filter((x) => !x.checked);
  nudge.hidden = !off.length;
  if (!off.length) return;
  // সবে যেটা বাদ দিল তার কথা; সেটা আবার টিক দিলে বাদ থাকা শেষটার কথা
  const x = changed && !changed.checked ? changed : off[off.length - 1];
  nudge.querySelector("[data-why]").textContent = x.dataset.why;
}
pickBox?.addEventListener("change", (e) => e.target.matches("input[data-pick]") && paintPicks(e.target));
pickBox?.querySelector("[data-all]")?.addEventListener("click", () => {
  pickBox.querySelectorAll("input[data-pick]").forEach((x) => (x.checked = true));
  paintPicks();
});

const bnNum = (n) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]);
export function applyPrice(p, worth = 2000) {
  if (!p || !p.price) return;
  document.querySelectorAll("[data-price]").forEach((el) => (el.textContent = `₹${p.price}`));
  document.querySelectorAll("[data-save]").forEach((el) => (el.textContent = `${bnNum(Math.round((1 - p.price / worth) * 100))}% কম`));
  document.querySelectorAll("[data-perday]").forEach((el) => (el.textContent = `রোজ ${bnNum(Math.round(p.price / 30))} টাকার মতো`));
  if (pickBox) {
    fullPrice = p.price;
    paintPicks();
  }
  const note = document.getElementById("earlyNote");
  if (note) {
    if (p.left > 0 && p.early) {
      note.innerHTML = `<b>₹${p.early}-এ আর মাত্র ${bnNum(p.left)} জন পাবেন।</b> তারপর দাম ₹${p.full}।`;
      note.hidden = false;
    } else note.hidden = true;
  }
}
// [data-gift] → "প্রথম কয়েকজন সঙ্গে আরেকটা বই ফ্রি" (জায়গা না থাকলে লুকোনো)
let giftShown = false;
function applyGift(g) {
  giftShown = !!(g && g.left > 0);
  document.querySelectorAll("[data-gift]").forEach((el) => {
    el.hidden = !giftShown;
    if (!giftShown) return;
    el.querySelector("[data-gift-left]").textContent = `আর মাত্র ${bnNum(g.left)} জন পাবে`;
    el.querySelector("[data-gift-worth]").textContent = `₹${g.worth}`;
  });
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
    applyGift(p.gift);
  } catch {}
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
    [order] = await Promise.all([shopCall("order", { product, tz, ...(pickBox?.dataset.picks === product ? { picks: picksOf() } : {}), ...(giftShown ? { gift: true } : {}) }), loadCheckout()]);
  } catch (e) {
    busy = false;
    if (e?.code === "gift_gone") {
      applyGift(null);
      say("ফ্রি বইটা এইমাত্র অন্য একজন নিয়ে নিয়েছে। ফ্রি বই ছাড়া কিনতে চাইলে আবার বোতাম চাপো।");
      return;
    }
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
  // যে জিনিসের বাংলাদেশের পাতা নেই: পেমেন্ট খুলে আটকে যাওয়ার বদলে আগে বলে দাও
  if (inBangladesh()) return void say("বাংলাদেশ থেকে এখনও এটা কেনা যাচ্ছে না। ভারতীয় পেমেন্ট লাগে।");
  buy(a.dataset.buy);
});
