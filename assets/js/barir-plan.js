// বাড়ির প্ল্যান: হিরোর বাড়ি, জমির লাইভ ছবি, ৫ ধাপের ফর্ম, আর পেমেন্ট (shop function → Razorpay)।
// দাম আসলে ঠিক হয় supabase/functions/shop/index.ts-এ ("barir-plan"); এখানকার দাম শুধু সার্ভার না পেলে দেখানোর জন্য।
// দাম বদলালে দু'জায়গাতেই বদলাও।
import { shopCall, buy, inBangladesh } from "./shop.js?v=202612201847";
import { LET, bn, area, clockwise, sides, sideDir, tangled, solve, toText, fit, px, ft, upright, drawPlan, NORTH } from "./plot.js?v=202612201847";

const PRODUCT = "barir-plan";
let TIERS = { 1: 2000, 2: 2500, 3: 3000, 4: 3500 };   // এখন কত তলা হবে → দাম
// দাম পাতার কোথাও দেখানো হয় না, শুধু ফর্মের শেষ ধাপের হিসেবে
const ADDONS = [
  { id: "cost", name: "কোন কাজে কত টাকা লাগবে", line: "ভিত, গাঁথনি, ছাদ, প্লাস্টার, রং: কোন ধাপে মোটামুটি কত টাকা হাতে রাখতে হবে।", price: 49 },
  { id: "electric", name: "ইলেকট্রিকের প্ল্যান", line: "সুইচ, আলো, ফ্যান, এসি আর মিটার কোথায়, তার কোথা দিয়ে যাবে।", price: 199 },
  { id: "plumbing", name: "জল আর পাইপের প্ল্যান", line: "ট্যাঙ্ক, কল, বাথরুমের লাইন, সেপটিক ট্যাঙ্ক আর নোংরা জলের রাস্তা।", price: 199 },
  { id: "colour", name: "রঙের আইডিয়া", line: "ভেতরে-বাইরে কোন দেওয়ালে কোন রং, শেডের নাম সহ।", price: 99 },
  { id: "front", name: "সামনের আর চারপাশের 3D ছবি", line: "বাড়িটা তৈরি হলে সামনে আর চারপাশ থেকে কেমন দেখাবে।", price: 499 },
  { id: "material", name: "মালপত্রের হিসেব", line: "ইট, বালি, সিমেন্ট, রড, পাথর: কোনটা মোটামুটি কতটা লাগবে।", price: 299 },
  { id: "interior", name: "ঘর সাজানোর প্ল্যান", line: "খাট, আলমারি, রান্নাঘরের তাক কোথায় বসালে জায়গা বাঁচে।", price: 299 },
];
const DIR = { n: "উত্তর", s: "দক্ষিণ", e: "পুব", w: "পশ্চিম" };
const NEAR = [
  { id: "pond", name: "পুকুর, খাল বা নদী", side: 1, tip: "পাড়ের মাটি নরম হয়। ভিত কতটা গভীর হবে আর পাড় বাঁধাতে হবে কি না, দেখা হবে।" },
  { id: "low", name: "নিচু বা ভরাট করা জমি", tip: "ভরাট মাটি বসে যেতে পারে। মেঝে কত উঁচু হবে আর ভিত কোন ধরনের, আলাদা করে ভাবতে হবে।" },
  { id: "hwy", name: "হাইওয়ে বা বড় রাস্তা", side: 1, tip: "রাস্তা চওড়া হওয়ার কথা মাথায় রেখে কতটা ছাড়তে হবে, আর শোবার ঘর শব্দ থেকে কতটা দূরে।" },
  { id: "rail", name: "রেললাইন", side: 1, tip: "ট্রেনের কাঁপুনি ধরে কাঠামো ভাবতে হয়। রেলের জমির কাছে হলে আলাদা অনুমতিও লাগতে পারে।" },
  { id: "wire", name: "মাথার ওপর দিয়ে বিদ্যুতের লাইন", tip: "ছাদ আর বারান্দা লাইন থেকে নিরাপদ দূরত্বে রাখতে হবে।" },
  { id: "joint", name: "একদম গায়ে লাগানো বাড়ি", tip: "পাশের বাড়ির ভিত বাঁচিয়ে মাটি কাটতে হবে, আর সেদিকে জানালা হবে না।" },
];
const COUNTS = [["floors", "এখন কত তলা করবে?", 1, 1, 4], ["bed", "মোট শোবার ঘর", 2, 1, 10], ["bath", "মোট বাথরুম", 1, 1, 8], ["kitchen", "রান্নাঘর", 1, 1, 4]];
const EXTRAS = [["god", "ঠাকুরঘর"], ["dining", "বসার বা খাবার ঘর"], ["balcony", "বারান্দা"], ["garage", "গাড়ি বা বাইক রাখার জায়গা"], ["shop", "দোকানঘর"], ["elder", "নিচে বয়স্কদের ঘর"]];

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const rs = (n) => "₹" + Number(n).toLocaleString("en-IN");
const f = $("#f");

// ── হিরোর বাড়ি ───────────────────────────
const LOOK = {
  baire: "বাইরে থেকে সব নতুন বাড়িই সুন্দর। যা নিয়ে পরে পস্তাতে হয়, সেটা দেওয়ালের ভেতরে আর মাটির নিচে।",
  rod: "ঢালাই হয়ে গেলে এই রড আর কোনোদিন দেখা যায় না। কত তলার ভিত, কোথায় কতটা রড, আগে ঠিক না হলে পরে আর ঠিক করা যায় না।",
  tar: "তারের পাইপ বসে ছাদ ঢালাই আর প্লাস্টারের আগে। পরে একটা সুইচ সরাতেও নতুন দেওয়াল কাটতে হয়।",
  jol: "ওপরের বাথরুমের ঠিক নিচে রান্নাঘর বা বাথরুম থাকলে পাইপ কম লাগে। এলোমেলো হলে দেওয়ালে দেওয়ালে ভেজা দাগ।",
};
function look(l) {
  $("#house").dataset.layer = l;
  $("#lookP").textContent = LOOK[l];
  $$("[data-l]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.l === l));
}
// একবার নিজে থেকে ভেতরটা দেখায়; ভিজিটর কিছু চাপলে থেমে যায়
let autoLook = setTimeout(() => look("rod"), 3000);
$$("[data-l]").forEach((b) => (b.onclick = () => { clearTimeout(autoLook); look(b.dataset.l); }));

$("#sample").innerHTML = drawPlan({ P: [[0, 0], [38, 0], [34, 42], [0, 42]], road: "e", face: "e", near: { pond: "w" }, floors: 1, bed: 2, bath: 1, extra: ["god", "dining"] });

// ── জমি আঁকা ───────────────────────────
// base = আঁকা আকার, want = প্রতিটা পাশের লেখা মাপ (ফুট), P = মাপ মেলানোর পরের আসল আকার
const SHAPES = {
  rect: ["চারকোনা", [[0, 0], [30, 0], [30, 40], [0, 40]]],
  tri: ["তিনকোনা, ব-এর মতো", [[0, 22], [42, 0], [42, 44]]],
  ell: ["এল (L)-এর মতো", [[0, 0], [22, 0], [22, 24], [44, 24], [44, 46], [0, 46]]],
  slant: ["একদিক হেলানো", [[0, 0], [44, 0], [30, 44], [0, 44]]],
  free: ["নিজে আঁকব", null],
};
const PLUS = 0.27; // "+" পাশের কতটা দূরে
const MAXP = LET.length;
const pad = { shape: "rect", base: [], want: [], P: [], ok: true, drawing: false, dots: [], sel: -1, touched: new Set() };
const DRAWVIEW = { k: 4, cx: 50, cy: 50 }; // আঁকার পাতা ১০০ ফুট চওড়া, এক ঘর ১০ ফুট
const live = $("#live");
let view = DRAWVIEW, drag = null;

function setShape(P) {
  Object.assign(pad, { base: clockwise(P), drawing: false, dots: [], sel: -1, ok: true });
  pad.P = pad.base;
  pad.want = sides(pad.P).map((d) => Math.max(1, Math.round(d)));
  pad.touched.clear();
  sideRows();
}
function pickShape(id) {
  pad.shape = id;
  if (SHAPES[id][1]) setShape(SHAPES[id][1]);
  else { Object.assign(pad, { drawing: true, dots: [], P: [], sel: -1 }); sideRows(); }
}
function typeSide(i, v) {
  if (!(v > 0)) { pad.want[i] = NaN; return; }
  pad.want[i] = v;
  pad.touched.add(i);
  // চারকোনা জমিতে একটা পাশ লিখলে উল্টো দিকেরটাও তাই ধরে, যতক্ষণ না নিজে বদলায়
  const o = (i + 2) % 4;
  if (pad.shape === "rect" && !pad.touched.has(o)) { pad.want[o] = v; $(`[data-side="${o}"]`).value = v; }
  if (pad.want.every((w) => w > 0)) Object.assign(pad, solve(pad.base, pad.want));
}
function sideRows() {
  $("#sides").innerHTML = pad.P.map((_, i) => `<label><svg class="mini" data-mini="${i}" viewBox="150 150 100 100" aria-hidden="true"></svg><span><b>${LET[i]} থেকে ${LET[(i + 1) % pad.P.length]}</b><small data-sd="${i}"></small></span><span class="unit"><input data-side="${i}" type="number" inputmode="decimal" min="1" max="1000" step="any" value="${pad.want[i]}"><em>ফুট</em></span></label>`).join("");
}

const HINT = {
  draw: ["জমির একটা কোণ ধরে শুরু করো। ছবিতে চাপ দিলে বিন্দু বসবে। একটা ছোট ঘর মানে ১০ ফুট।", "পরের কোণে চাপ দাও। এভাবে জমির চারপাশ ঘুরে এসো।", "সব কোণ বসানো হলে “আঁকা শেষ” চাপো। ঠিক মাপ এর পরে লিখতে পারবে।"],
  edit: "কোণ ধরে টানলে আকার বদলায়। + চাপলে নতুন কোণ বসে।",
};
// মাপের ঘরের পাশে ছোট জমি: এই পাশটাই লাল, যাতে ওপরের ছবিতে ফিরে দেখতে না হয়
function mini(i) {
  const v = fit(pad.P, 56), Q = pad.P.map((p) => px(v, p)), j = (i + 1) % Q.length;
  const mx = Q.reduce((s, q) => s + q[0], 0) / Q.length, my = Q.reduce((s, q) => s + q[1], 0) / Q.length;
  const tag = (k) => {
    const [x, y] = Q[k], d = Math.hypot(x - mx, y - my) || 1;
    return `<g transform="translate(${(x + ((x - mx) / d) * 8).toFixed(1)} ${(y + ((y - my) / d) * 8).toFixed(1)})"><circle r="11"/><text y="5">${LET[k]}</text></g>`;
  };
  return `<polygon points="${Q.map((q) => q.map((n) => n.toFixed(1)).join()).join(" ")}"/><path d="M${Q[i].join()}L${Q[j].join()}"/>${tag(i)}${tag(j)}`;
}
// মাপ এখন না দিলে জমির ছবির জায়গায় একটা নমুনা: ঠিক এভাবে পাঠালেই চলবে
const HOW = {
  here: ["এখানেই দেব", "আকার বেছে মাপ লিখব"],
  wa: ["মাপ জানি না", "পরে WhatsApp-এ জানাব", "জমির মাপ পরে WhatsApp-এ জানিও। ফিতে দিয়ে সব পাশ মেপে লিখলেই হবে, দলিলের ছবি দিলেও চলবে।", "পরে WhatsApp-এ জানাব"],
  paper: ["খাতায় এঁকে পাঠাব", "ছবি তুলে WhatsApp-এ দেব", "জমিটা খাতায় এঁকে, পাশে পাশে মাপ লিখে, একটা ছবি তুলে পরে WhatsApp-এ পাঠিও। হাতে আঁকা বাঁকা হলেও অসুবিধে নেই।", "খাতায় এঁকে WhatsApp-এ ছবি পাঠাব"],
};
const later = () => (val("how") in HOW && val("how") !== "here" ? HOW[val("how")] : null);
const SAMPLE = {
  wa: `<rect width="400" height="400" fill="#E9E2D3"/><g class="s-h"><rect x="36" y="46" width="328" height="222" rx="20" fill="#D8F3C8"/><path d="M350 250l34 22-44-6z" fill="#D8F3C8"/>
    <text x="62" y="84">উত্তর দিক ৩২ ফুট</text><text x="62" y="122">পুব দিক ৪৫ ফুট</text><text x="62" y="160">দক্ষিণ দিক ৩০ ফুট</text><text x="62" y="198">পশ্চিম দিক ৪৫ ফুট</text><text x="62" y="240" class="s-b">রাস্তা দক্ষিণ দিকে</text></g>
    <g class="s-c"><rect x="60" y="304" width="280" height="56" rx="10" fill="#1F2E38"/><text x="200" y="333">এভাবে লিখলেই হবে</text></g>`,
  paper: `<rect width="400" height="400" fill="#6B4A35"/><g transform="rotate(-2 200 180)"><rect x="34" y="20" width="332" height="292" fill="#FFFDF4"/><path d="M34 62H366M34 100H366M34 138H366M34 176H366M34 214H366M34 252H366M34 290H366" stroke="#C9D8E4" stroke-width="1.500"/><path d="M66 20V312" stroke="#E7A79A" stroke-width="2"/>
    <g fill="none" stroke="#24407A" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"><path d="M121 72C170 69 230 75 288 70M288 70C285 118 296 170 290 222M291 222C230 227 170 219 113 224M113 224C119 170 112 120 121 72"/><path d="M96 258C170 254 250 262 322 257M98 286C170 290 250 283 320 287" stroke-width="2.500"/></g>
    <g class="s-h" fill="#24407A"><text x="200" y="52" text-anchor="middle">৩২ ফুট</text><text text-anchor="middle" transform="translate(318 148) rotate(90)">৪৫ ফুট</text><text x="200" y="204" text-anchor="middle">৩০ ফুট</text><text text-anchor="middle" transform="translate(94 150) rotate(-90)">৪৫ ফুট</text><text x="208" y="280" text-anchor="middle">রাস্তা</text></g></g>
    <g class="s-c"><rect x="60" y="330" width="280" height="52" rx="10" fill="#1F2E38"/><text x="200" y="357">এভাবে আঁকলেই হবে</text></g>`,
};
function drawLive() {
  if (later()) {
    $("#tools").hidden = true; $("#sketchNote").hidden = false;
    $("#sketchNote").textContent = "শুধু নমুনা। তোমার জমির মাপ আলাদা হবে।";
    live.classList.remove("edit", "drawing");
    live.setAttribute("aria-label", "মাপ কীভাবে পাঠাবে তার নমুনা");
    $(".pic", live).innerHTML = SAMPLE[val("how")]; $(".hand", live).innerHTML = "";
    return;
  }
  live.setAttribute("aria-label", "তোমার জমির ছবি");
  $("#sketchNote").textContent = "আন্দাজের ছবি। আসল প্ল্যান আলাদা করে আঁকা হবে।";
  const edit = step === 0;
  $("#tools").hidden = !edit;
  live.classList.toggle("edit", edit);
  live.classList.toggle("drawing", edit && pad.drawing);
  let pic, hand = "";
  const knob = (p, i, sel) => `<g class="knob${sel ? " on" : ""}" data-v="${i}" tabindex="0" role="button" aria-label="কোণ ${LET[i]}" transform="translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})"><circle r="22" fill="transparent"/><circle class="dot" r="12"/><text class="p-t">${LET[i]}</text></g>`;
  if (pad.drawing) {
    view = DRAWVIEW;
    const Q = pad.dots.map((p) => px(view, p));
    let grid = "";
    for (let i = 1; i < 10; i++) grid += `M${i * 40} 0V400M0 ${i * 40}H400`;
    pic = `<path class="p-grid" d="${grid}"/><polyline class="p-line" points="${Q.map((q) => q.join()).join(" ")}"/>` + pad.dots.slice(1).map((p, i) => {
      const a = Q[i], b = Q[i + 1];
      const r = upright((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI);
      return `<text class="p-t p-d" transform="translate(${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2}) rotate(${r})" y="-12">${bn(Math.round(Math.hypot(p[0] - pad.dots[i][0], p[1] - pad.dots[i][1])))} ফুট</text>`;
    }).join("") + NORTH;
    hand = Q.map((q, i) => knob(q, i, false)).join("");
  } else {
    if (!drag) view = fit(pad.P);
    pic = drawPlan({ ...state(), P: pad.P, labels: pad.want.map((w) => w || 0), along: edit ? 0.62 : 0.5 }, view);
    if (edit) {
      const Q = pad.P.map((p) => px(view, p));
      if (pad.P.length < MAXP) hand = Q.map((a, i) => { const b = Q[(i + 1) % Q.length]; return Math.hypot(a[0] - b[0], a[1] - b[1]) < 70 ? "" : `<g class="plus" data-m="${i}" transform="translate(${(a[0] + (b[0] - a[0]) * PLUS).toFixed(1)} ${(a[1] + (b[1] - a[1]) * PLUS).toFixed(1)})"><circle r="18" fill="transparent"/><circle class="dot" r="8"/><path d="M-4 0H4M0 -4V4"/></g>`; }).join("");
      hand += Q.map((q, i) => knob(q, i, i === pad.sel)).join("");
    }
  }
  $(".pic", live).innerHTML = pic;
  if (drag) $(`[data-v="${drag.i}"]`, live).setAttribute("transform", `translate(${px(view, pad.P[drag.i]).join(" ")})`);
  else $(".hand", live).innerHTML = hand;

  const n = pad.dots.length;
  $("#plotHint").textContent = pad.drawing ? HINT.draw[Math.min(2, n >= 3 ? 2 : n ? 1 : 0)] : HINT.edit;
  $("#undo").hidden = !pad.drawing || !n;
  $("#done").hidden = !pad.drawing || n < 3;
  $("#del").hidden = pad.drawing || pad.sel < 0 || pad.P.length < 4;
  if (pad.sel >= 0) $("#del").textContent = `“${LET[pad.sel]}” কোণ মুছে দাও`;
  $("#redo").hidden = pad.drawing || pad.shape !== "free";
  $("#sketchNote").hidden = edit;
  $$("[data-sd]").forEach((e) => (e.textContent = sideDir(pad.P, +e.dataset.sd) + " দিক"));
  $$("[data-mini]").forEach((e) => (e.innerHTML = mini(+e.dataset.mini)));
  $("#size").textContent = pad.drawing || !pad.P.length ? "" : `জমি প্রায় ${bn(Math.round(area(pad.P)).toLocaleString("en-IN"))} বর্গফুট, মানে ${bn((area(pad.P) / 720).toFixed(1))} কাঠা বা ${bn((area(pad.P) / 435.6).toFixed(1))} শতক।`;
}
const at = (e) => { const r = live.getBoundingClientRect(); return ft(view, [((e.clientX - r.left) * 400) / r.width, ((e.clientY - r.top) * 400) / r.height]).map(Math.round); };
function moved() { // টেনে বা তীর চেপে সরানোর পরে: নতুন আকার থেকে মাপ
  pad.base = pad.P; pad.ok = true;
  pad.want = sides(pad.P).map((d) => Math.max(1, Math.round(d)));
  pad.want.forEach((w, i) => { const el = $(`[data-side="${i}"]`); if (el) el.value = w; });
}
live.addEventListener("pointerdown", (e) => {
  const k = e.target.closest("[data-v]");
  if (!k || step || pad.drawing || later()) return;
  e.preventDefault();
  drag = { i: +k.dataset.v };
  pad.sel = drag.i;
  live.setPointerCapture(e.pointerId);
  drawLive();
});
live.addEventListener("pointermove", (e) => {
  if (!drag) return;
  // ছবির বাইরে নয়
  const p = at(e).map((n, j) => { const m = 188 / view.k, c = j ? view.cy : view.cx; return Math.min(c + m, Math.max(c - m, n)); });
  if (p.join() === pad.P[drag.i].join()) return;
  pad.P = pad.P.map((q, i) => (i === drag.i ? p : q));
  moved(); fail(); drawLive();
});
["pointerup", "pointercancel"].forEach((t) => live.addEventListener(t, () => { if (drag) { drag = null; refresh(); } }));
live.addEventListener("click", (e) => {
  if (step || later()) return;
  const m = e.target.closest("[data-m]");
  if (m && !pad.drawing) {
    const i = +m.dataset.m, a = pad.P[i], b = pad.P[(i + 1) % pad.P.length];
    const P = [...pad.P];
    P.splice(i + 1, 0, [a[0] + (b[0] - a[0]) * PLUS, a[1] + (b[1] - a[1]) * PLUS]);
    setShape(P); pad.shape = pad.shape === "free" ? "free" : "own"; pad.sel = i + 1;
    return refresh();
  }
  if (!pad.drawing) return;
  const p = at(e), near = pad.dots.findIndex((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 5);
  if (near === 0 && pad.dots.length > 2) return finish();
  if (near >= 0 || pad.dots.length >= MAXP) return;
  pad.dots.push(p); fail(); refresh();
});
live.addEventListener("keydown", (e) => {
  const k = e.target.closest("[data-v]"), d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
  if (!k || !d || step || pad.drawing) return;
  e.preventDefault();
  const i = +k.dataset.v;
  pad.sel = i;
  pad.P = pad.P.map((q, j) => (j === i ? [q[0] + d[0], q[1] + d[1]] : q));
  moved(); refresh();
  $(`[data-v="${i}"]`, live).focus();
});
function finish() { const P = pad.dots; setShape(P); if (tangled(pad.P)) fail("দাগগুলো একে অন্যের ওপর দিয়ে গেছে। কোণগুলো টেনে ঠিক করে নাও।"); refresh(); }
$("#done").onclick = finish;
$("#undo").onclick = () => { pad.dots.pop(); refresh(); };
$("#redo").onclick = () => { pickShape("free"); fail(); refresh(); };
$("#del").onclick = () => { const s = pad.shape; setShape(pad.P.filter((_, i) => i !== pad.sel)); pad.shape = s === "free" ? "free" : "own"; refresh(); };

// ── ফর্ম বানানো ───────────────────────────
const radio = (name, v, label, on) => `<label><input type="radio" name="${name}" value="${v}"${on ? " checked" : ""}><b>${label}</b></label>`;
$("#how").innerHTML = Object.entries(HOW).map(([id, [n, t]]) => `<label><input type="radio" name="how" value="${id}"${id === "here" ? " checked" : ""}><b>${n}<small>${t}</small></b></label>`).join("");
$("#shapes").innerHTML = Object.entries(SHAPES).map(([id, [n]]) => `<label><input type="radio" name="shape" value="${id}"${id === "rect" ? " checked" : ""}><b>${n}</b></label>`).join("");
$$("[data-dirs]").forEach((el) => {
  const n = el.dataset.dirs;
  el.innerHTML = Object.entries(DIR).map(([k, v]) => radio(n, k, v)).join("") + (el.dataset.any ? radio(n, "any", el.dataset.any, true) : "");
});
$("#near").innerHTML = NEAR.map((x) => `<div><label class="pick"><input type="checkbox" name="near" value="${x.id}"><span class="box" aria-hidden="true">✓</span><b>${x.name}</b></label>
  <div class="more" id="m-${x.id}" hidden><p class="hint">${x.tip}</p>${x.side ? `<div class="chips" role="radiogroup" aria-label="${x.name} কোন দিকে">${Object.entries(DIR).map(([k, v]) => radio("side-" + x.id, k, v)).join("")}</div>` : ""}</div></div>`).join("");
$("#counts").innerHTML = COUNTS.map(([id, name, v]) => `<div><span>${name}</span><span class="cnt"><button type="button" data-c="${id}" data-d="-1" aria-label="${name} কমাও">−</button><output id="c-${id}">${bn(v)}</output><button type="button" data-c="${id}" data-d="1" aria-label="${name} বাড়াও">+</button></span></div>`).join("");
$("#extras").innerHTML = EXTRAS.map(([id, n]) => `<label><input type="checkbox" name="extra" value="${id}"${id === "dining" ? " checked" : ""}><b>${n}</b></label>`).join("");
$("#adds").innerHTML = ADDONS.map((a) => `<label><input type="checkbox" name="addon" value="${a.id}"><i class="box" aria-hidden="true" style="font-style:normal">✓</i><div>${a.name}<span>${a.line}</span></div></label>`).join("");

const FLOOR = { 1: "একতলা", 2: "দোতলা", 3: "তিনতলা", 4: "চারতলা" };
const counts = Object.fromEntries(COUNTS.map(([id, , v]) => [id, v]));
const val = (n) => new FormData(f).get(n) || "";
const all = (n) => new FormData(f).getAll(n);

function state() {
  const near = {};
  all("near").forEach((id) => (near[id] = val("side-" + id) || true));
  return { road: val("road"), face: val("face") === "any" ? "" : val("face"), near, ...counts, extra: all("extra") };
}
const picked = () => ADDONS.filter((a) => all("addon").includes(a.id));
const base = () => TIERS[counts.floors];
const total = () => base() + picked().reduce((n, a) => n + a.price, 0);

let lastTotal = 0;
function refresh() {
  const L = later();
  $$("[data-here]").forEach((e) => (e.hidden = !!L));
  $("#later").hidden = $("#roadNote").hidden = !L;
  $("#later").textContent = L ? L[2] : "";
  $("#when").innerHTML = L ? "জমির মাপ পাঠানোর <b>২৪ ঘণ্টার মধ্যে</b> সব প্ল্যান তোমার WhatsApp-এ চলে যাবে।" : "<b>২৪ ঘণ্টার মধ্যে</b> সব প্ল্যান তোমার WhatsApp-এ চলে যাবে।";
  NEAR.forEach((x) => ($("#m-" + x.id).hidden = !all("near").includes(x.id)));
  COUNTS.forEach(([id, , , lo, hi]) => {
    $("#c-" + id).textContent = bn(counts[id]);
    $(`[data-c=${id}][data-d="-1"]`).disabled = counts[id] <= lo;
    $(`[data-c=${id}][data-d="1"]`).disabled = counts[id] >= hi;
  });
  // ভিত কখনো এখনকার তলার চেয়ে কম হতে পারে না
  $$("[name=future]").forEach((r) => { r.closest("label").hidden = +r.value < counts.floors; });
  if (+val("future") < counts.floors) $(`[name=future][value="${counts.floors}"]`).checked = true;
  drawLive();
  const bump = lastTotal && lastTotal !== total();
  lastTotal = total();
  $("#bill").innerHTML = `<div><span>স্ট্রাকচারাল ড্রয়িং আর প্ল্যান, ${FLOOR[counts.floors]}</span><span>${rs(base())}</span></div>${picked().map((a) => `<div><span>${a.name} <button type="button" data-rm="${a.id}" aria-label="${a.name} বাদ দাও">বাদ দাও</button></span><span>${rs(a.price)}</span></div>`).join("")}<div class="sum${bump ? " bump" : ""}"><span>মোট</span><span>${rs(total())}</span></div>`;
  if (step === LAST) $("#next").textContent = `${rs(total())} দিয়ে অর্ডার করো`;
  save();
}

// উত্তরগুলো এই ট্যাবে রেখে দেয়, পাতা রিফ্রেশ হলেও হারায় না
function save() {
  try { sessionStorage.setItem("sl_bari", JSON.stringify({ counts, plot: { shape: pad.shape, base: pad.base, want: pad.want, drawing: pad.drawing, dots: pad.dots }, v: [...new FormData(f)].filter(([k]) => k !== "agree") })); } catch {}
}
function restore() {
  let d;
  try { d = JSON.parse(sessionStorage.getItem("sl_bari")); } catch {}
  if (!d?.v) return;
  Object.assign(counts, d.counts);
  if (d.plot?.base?.length) {
    Object.assign(pad, d.plot);
    if (!pad.drawing) { pad.P = pad.base; if (pad.want.every((w) => w > 0)) Object.assign(pad, solve(pad.base, pad.want)); pad.want.forEach((_, i) => pad.touched.add(i)); }
    sideRows();
  }
  $$("input[type=checkbox]", f).forEach((c) => (c.checked = false));
  d.v.forEach(([k, v]) => {
    $$(`[name="${k}"]`, f).forEach((el) => {
      if (el.type === "radio" || el.type === "checkbox") { if (el.value === v) el.checked = true; } else el.value = v;
    });
  });
}

// ── ধাপ ───────────────────────────
const steps = $$("[data-step]"), LAST = steps.length - 1;
let step = 0;
const digits = (s) => s.replace(/[০-৯]/g, (d) => "০১২৩৪৫৬৭৮৯".indexOf(d)).replace(/\D/g, "").replace(/^(?:91|0)(?=\d{10}$)/, "");
const problem = () => {
  if (step === 0 && !later()) {
    if (pad.drawing) return [pad.dots.length < 3 ? "জমির অন্তত তিনটে কোণ বসাও।" : "সব কোণ বসানো হলে “আঁকা শেষ” চাপো।", "[name=shape]:checked"];
    const bad = pad.want.findIndex((w) => !(w >= 1 && w <= 1000));
    if (bad >= 0) return [`“${LET[bad]} থেকে ${LET[(bad + 1) % pad.P.length]}” পাশের মাপ ফুটে লেখো।`, `[data-side="${bad}"]`];
    if (!pad.ok) return ["এই মাপে পাশগুলো জোড়া লাগছে না। একটা পাশ বাকি সবগুলোর যোগফলের চেয়ে বড় হয়ে গেছে, আবার মিলিয়ে দেখো।", "[data-side]"];
    if (tangled(pad.P)) return ["জমির দাগ একে অন্যের ওপর দিয়ে গেছে। কোণ টেনে ঠিক করো।", "[data-side]"];
    if (area(pad.P) < 100) return ["জমিটা খুব ছোট দেখাচ্ছে। মাপগুলো আবার দেখো।", "[data-side]"];
    if (!val("road")) return ["রাস্তা জমির কোন দিকে, বেছে দাও।", "[name=road]"];
  }
  if (step === 1 && !later()) {
    const x = NEAR.find((x) => x.side && all("near").includes(x.id) && !val("side-" + x.id));
    if (x) return [`${x.name} জমির কোন দিকে, বেছে দাও।`, `[name=side-${x.id}]`];
  }
  if (step === LAST) {
    if (val("name").trim().length < 2) return ["তোমার নাম লেখো।", "[name=name]"];
    if (!/^[6-9]\d{9}$/.test(digits(val("wa")))) return ["১০ সংখ্যার WhatsApp নম্বর লেখো। ড্রয়িং এই নম্বরেই যাবে।", "[name=wa]"];
    if (val("place").trim().length < 3) return ["বাড়ি কোথায় হবে, জায়গার নাম আর জেলা লেখো।", "[name=place]"];
    if (!val("agree")) return ["অর্ডারের আগে শেষের টিকটা দাও।", "[name=agree]"];
  }
};
function fail(msg) { const e = $("#err"); e.textContent = msg || ""; e.hidden = !msg; }
function go(n, move = true) {
  step = n;
  steps.forEach((s, i) => (s.hidden = i !== n));
  $("#tape").style.width = `${((n + 1) / steps.length) * 100}%`;
  $("#stepno").textContent = `${bn(steps.length)} ধাপের ${bn(n + 1)} নম্বর`;
  $("#back").hidden = !n;
  $("#next").textContent = "পরেরটা";
  fail(); refresh();
  if (move) {
    (innerWidth > 860 ? f : $(".desk")).scrollIntoView({ block: "start" });
    const l = $("legend", steps[n]); l.tabIndex = -1; l.style.outline = "none"; l.focus({ preventScroll: true });
  }
}

// admin → অর্ডার-এ ঠিক এভাবেই দেখা যায়
function details() {
  const s = state(), L = later(), name = (list, id) => list.find((x) => x[0] === id)[1];
  const d = {
    "নাম": val("name").trim(), "WhatsApp": digits(val("wa")), "জায়গা": val("place").trim(),
    ...(L ? { "জমির মাপ": L[3] } : {
    "জমি": `${pad.P.length} কোণ, প্রায় ${Math.round(area(pad.P))} বর্গফুট`,
    "জমির পাশ": pad.want.map((w, i) => `${LET[i]}-${LET[(i + 1) % pad.P.length]} ${w} ফুট (${sideDir(pad.P, i)})`).join(", "),
    "জমির নকশা": toText(pad.P),   // admin এটা থেকে ছবি আঁকে
    }),
    "রাস্তা": DIR[s.road] || "পরে জানাব", "বাড়ির মুখ": DIR[s.face] || "আমরা ঠিক করব",
    "চারপাশ": NEAR.filter((x) => s.near[x.id]).map((x) => x.name + (DIR[s.near[x.id]] ? ` (${DIR[s.near[x.id]]})` : "")).join(", ") || "কিছু নেই",
    "মাটি পরীক্ষা": val("soil"),
    "এখন কত তলা": String(s.floors), "ভিত কত তলার": val("future"),
    "শোবার ঘর": String(s.bed), "বাথরুম": String(s.bath), "রান্নাঘর": String(s.kitchen),
    "আর চাই": s.extra.map((id) => name(EXTRAS, id)).join(", ") || "কিছু না",
    "বাস্তু": val("vastu"), "বাজেট": val("budget") || "ঠিক হয়নি",
  };
  if (val("note").trim()) d["আরও কথা"] = val("note").trim();
  return d;
}

f.addEventListener("submit", async (e) => {
  e.preventDefault();
  const p = problem();
  if (p) { fail(p[0]); $(p[1], f).focus(); return; }
  fail();
  if (step < LAST) return go(step + 1);
  if (inBangladesh()) return fail("বাংলাদেশ থেকে এখনও অর্ডার করা যাচ্ছে না। ভারতীয় পেমেন্ট লাগে।");
  const btn = $("#next");
  btn.disabled = true;
  const ok = await buy(PRODUCT, {
    data: { addons: picked().map((a) => a.id), details: details() },
    description: "বাড়ির প্ল্যান ও স্ট্রাকচারাল ড্রয়িং",
    prefill: { name: val("name").trim(), contact: "+91" + digits(val("wa")) },
    page: "barir-plan-thanks.html",
  });
  btn.disabled = false;
  if (!ok) fail("পেমেন্ট এখন খোলা গেল না, কোনো টাকা কাটেনি। একটু পরে আবার চেষ্টা করো, নয়তো নিচের WhatsApp নম্বরে জানাও।");
});
$("#back").onclick = () => go(step - 1);
f.addEventListener("input", (e) => {
  if (e.target.name === "shape") pickShape(e.target.value);
  if (e.target.dataset.side) typeSide(+e.target.dataset.side, +e.target.value);
  fail(); refresh();
});
f.addEventListener("click", (e) => {
  const rm = e.target.closest("[data-rm]");
  if (rm) { $(`[name=addon][value=${rm.dataset.rm}]`).checked = false; return refresh(); }
  const b = e.target.closest("[data-c]");
  if (!b) return;
  const [, , , lo, hi] = COUNTS.find(([id]) => id === b.dataset.c);
  counts[b.dataset.c] = Math.min(hi, Math.max(lo, counts[b.dataset.c] + +b.dataset.d));
  // ঘর বাড়ালে-কমালে ছবির ঘরগুলো নতুন করে বসে
  const pic = $(".pic", live);
  pic.classList.add("pop"); clearTimeout(pic._t); pic._t = setTimeout(() => pic.classList.remove("pop"), 600);
  refresh();
});

// ফর্ম চোখের সামনে থাকলে নিচের বার সরে যায়
new IntersectionObserver(([x]) => $("#dock").classList.toggle("off", x.isIntersecting)).observe($("#form"));

pickShape("rect");
restore();
go(0, false);

// সার্ভারের আসল দাম
shopCall("price", { product: PRODUCT }).then((p) => {
  if (p.tiers) TIERS = p.tiers;
  ADDONS.forEach((a) => { if (p.addons?.[a.id]) a.price = p.addons[a.id].price; });
  refresh();
}).catch(() => {});

// ── ভিডিও: আগে আওয়াজ ছাড়া ছোট ফাইল চলে, বোতাম চাপলে আওয়াজ সহ শুরু থেকে (টাকার খাতার পাতার মতোই)
(()=>{const v=document.getElementById("vv"),s=document.getElementById("snd"),f=document.getElementById("vf");if(!v)return;
const PV="assets/video/barir-plan-preview.mp4",SD="assets/video/barir-plan-sound.mp4";let snd=false;
const fall=()=>{if(snd)return;if(!f.src)f.src="assets/video/barir-plan-loop.webp";f.hidden=false};
const go=()=>{if(snd||!v.paused)return;v.muted=true;const p=v.play();if(p)p.then(()=>{f.hidden=true}).catch(e=>{if(e&&e.name==="NotAllowedError")fall()})};
const on=()=>{snd=true;f.hidden=true;s.hidden=true;v.src=SD;v.muted=false;v.loop=false;v.controls=true;v.play().catch(()=>{})};
s.addEventListener("click",on);v.addEventListener("click",()=>{if(!snd)on()});f.addEventListener("click",on);
v.addEventListener("ended",()=>{if(!snd)return;snd=false;v.controls=false;v.src=PV;v.loop=true;s.hidden=false;go()});
go();v.addEventListener("canplay",go);setTimeout(()=>{if(v.paused&&!snd)fall()},2500);
["touchstart","pointerdown","scroll","keydown"].forEach(e=>addEventListener(e,go,{once:true,passive:true}));
document.addEventListener("visibilitychange",()=>{if(!document.hidden)go()})})();
