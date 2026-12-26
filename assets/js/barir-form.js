// বাড়ির প্ল্যানের ফর্ম (barir-plan-form.html): এক পর্দায় একটা প্রশ্ন, শেষে পেমেন্ট (shop function → Razorpay)।
// একটা-বাছো প্রশ্নে (data-pick) চাপ দিলেই পরেরটা আসে। ফোনের Back বোতাম আগের প্রশ্নে নিয়ে যায়।
// দাম আসলে ঠিক হয় supabase/functions/shop/index.ts-এ ("barir-plan"); এখানকার দাম শুধু সার্ভার না পেলে দেখানোর জন্য।
// দাম বদলালে দু'জায়গাতেই বদলাও।
import { shopCall, buy, inBangladesh } from "./shop.js?v=202612261137";
import { LET, bn, area, clockwise, sides, sideDir, normal, tangled, solve, toText, fit, px, ft, upright, NORTH } from "./plot.js?v=202612261137";

const PRODUCT = "barir-plan";
let TIERS = { 1: 2000, 2: 2500, 3: 3000, 4: 3500 };   // এখন কত তলা হবে → দাম
// দাম শুধু শেষ পর্দার হিসেবে দেখানো হয়
const ADDONS = [
  { id: "cost", name: "কোন কাজে কত টাকা লাগবে", line: "ভিত থেকে রং, কোন ধাপে মোটামুটি কত", price: 49 },
  { id: "electric", name: "ইলেকট্রিকের প্ল্যান", line: "সুইচ, আলো, ফ্যান, এসি কোথায় বসবে", price: 199 },
  { id: "plumbing", name: "জল আর পাইপের প্ল্যান", line: "ট্যাঙ্ক, কল, বাথরুমের লাইন, সেপটিক ট্যাঙ্ক", price: 199 },
  { id: "colour", name: "রঙের আইডিয়া", line: "কোন দেওয়ালে কোন রং, শেডের নাম সহ", price: 99 },
  { id: "front", name: "সামনের আর চারপাশের 3D ছবি", line: "তৈরি হলে বাড়িটা কেমন দেখাবে", price: 499 },
  { id: "material", name: "মালপত্রের হিসেব", line: "ইট, বালি, সিমেন্ট, রড মোটামুটি কতটা", price: 299 },
  { id: "interior", name: "ঘর সাজানোর প্ল্যান", line: "খাট, আলমারি, রান্নাঘরের তাক কোথায়", price: 299 },
];
const DIR = { n: "উত্তর", w: "পশ্চিম", e: "পুব", s: "দক্ষিণ" };
const NEAR = [
  { id: "pond", name: "পুকুর, খাল বা নদী", side: 1 },
  { id: "low", name: "নিচু বা ভরাট করা জমি" },
  { id: "hwy", name: "বড় রাস্তা বা হাইওয়ে", side: 1 },
  { id: "rail", name: "রেললাইন", side: 1 },
  { id: "wire", name: "মাথার ওপর দিয়ে বিদ্যুতের লাইন" },
  { id: "joint", name: "একদম গায়ে লাগানো বাড়ি" },
];
const COUNTS = [["bed", "শোবার ঘর", 2, 1, 10], ["bath", "বাথরুম", 1, 1, 8], ["kitchen", "রান্নাঘর", 1, 1, 4]];
const EXTRAS = [["dining", "বসার বা খাবার ঘর"], ["god", "ঠাকুরঘর"], ["balcony", "বারান্দা"], ["garage", "গাড়ি বা বাইক রাখার জায়গা"], ["shop", "দোকানঘর"], ["elder", "নিচে বয়স্কদের ঘর"]];
const FLOOR = { 1: "একতলা", 2: "দোতলা", 3: "তিনতলা", 4: "চারতলা" };
// how: [নাম, ছোট লেখা, শেষ পর্দার কথা, অর্ডারে যা লেখা থাকে]
const HOW = {
  here: ["হ্যাঁ, জানি", "এখানেই লিখে দেব"],
  wa: ["এখন জানি না", "পরে মেপে WhatsApp-এ জানাব", "জমির সব পাশ ফিতে দিয়ে মেপে WhatsApp-এ লিখে দিও, দলিলের ছবি দিলেও চলবে।", "পরে WhatsApp-এ জানাব"],
  paper: ["খাতায় এঁকে পাঠাব", "ছবি তুলে WhatsApp-এ দেব", "জমিটা খাতায় এঁকে, পাশে পাশে মাপ লিখে, ছবি তুলে WhatsApp-এ পাঠিও। বাঁকা হলেও অসুবিধে নেই।", "খাতায় এঁকে WhatsApp-এ ছবি পাঠাব"],
};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const rs = (n) => "₹" + Number(n).toLocaleString("en-IN");
const f = $("#f");
const val = (n) => new FormData(f).get(n) || "";
const all = (n) => new FormData(f).getAll(n);
const later = () => (val("how") === "wa" || val("how") === "paper" ? HOW[val("how")] : null);

// ── জমি ───────────────────────────
// base = আঁকা আকার, want = প্রতিটা পাশের মাপ (ফুট), P = মাপ মেলানোর পরের আকার,
// touched = যে পাশগুলোর মাপ সত্যিই জানা (লেখা বা আঁকা); বাকিগুলো ছবিতে "?"
const SHAPES = {
  rect: ["চারকোনা", [[0, 0], [30, 0], [30, 40], [0, 40]]],
  slant: ["একদিক হেলানো", [[0, 0], [44, 0], [30, 44], [0, 44]]],
  tri: ["তিনকোনা, ব-এর মতো", [[0, 22], [42, 0], [42, 44]]],
  ell: ["এল (L)-এর মতো", [[0, 0], [22, 0], [22, 24], [44, 24], [44, 46], [0, 46]]],
  free: ["অন্যরকম, নিজে আঁকব", null],
};
const PLUS = 0.27; // "+" পাশের কতটা দূরে
const MAXP = LET.length;
const pad = { shape: "", base: [], want: [], P: [], ok: true, drawing: false, bend: false, dots: [], sel: -1, touched: new Set() };
const DRAWVIEW = { k: 4, cx: 50, cy: 50 }; // আঁকার পাতা ১০০ ফুট চওড়া, এক ঘর ১০ ফুট
const live = $("#live");
let view = DRAWVIEW, drag = null, hot = -1;

function setShape(P, known) {
  Object.assign(pad, { base: clockwise(P), drawing: false, dots: [], sel: -1, ok: true });
  pad.P = pad.base;
  pad.want = sides(pad.P).map((d) => Math.max(1, Math.round(d)));
  pad.touched = new Set(known ? pad.want.keys() : []);
  sideRows();
}
function pickShape(id) {
  pad.shape = id; pad.bend = id === "free";
  if (SHAPES[id][1]) setShape(SHAPES[id][1]);
  else { Object.assign(pad, { drawing: true, dots: [], P: [], base: [], want: [], sel: -1 }); sideRows(); }
}
function typeSide(i, v) {
  if (!(v > 0)) { pad.touched.delete(i); return; }
  pad.want[i] = v;
  pad.touched.add(i);
  // চারকোনা জমিতে একটা পাশ লিখলে উল্টো দিকেরটাও তাই ধরে, যতক্ষণ না নিজে বদলায়
  const o = (i + 2) % 4, el = $(`[data-side="${o}"]`);
  if (pad.shape === "rect" && (!pad.touched.has(o) || el.dataset.auto)) { pad.want[o] = v; pad.touched.add(o); el.value = v; el.dataset.auto = 1; }
  Object.assign(pad, solve(pad.base, pad.want));
}
function sideRows() {
  hot = -1;
  $("#sides").innerHTML = pad.P.map((_, i) => `<label><span><b data-sd="${i}"></b> <small>${LET[i]} থেকে ${LET[(i + 1) % pad.P.length]}</small></span><span class="unit"><input data-side="${i}" type="number" inputmode="decimal" min="1" max="1000" step="any" autocomplete="off" value="${pad.touched.has(i) ? pad.want[i] : ""}"><em>ফুট</em></span></label>`).join("");
}

function plotPic() {
  const Q = pad.P.map((p) => px(view, p));
  return `<polygon class="p-plot" points="${Q.map((q) => q.map((n) => n.toFixed(1)).join()).join(" ")}"/>` + Q.map((a, i) => {
    const b = Q[(i + 1) % Q.length], [nx, ny] = normal(pad.P, i), k = pad.bend ? 0.62 : 0.5;
    const x = a[0] + (b[0] - a[0]) * k + nx * 20, y = a[1] + (b[1] - a[1]) * k + ny * 20, r = upright((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI);
    return (i === hot ? `<path class="hot" d="M${a.join()}L${b.join()}"/>` : "") + `<text class="p-t p-d" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${r.toFixed(1)})">${pad.touched.has(i) ? bn(+(+pad.want[i]).toFixed(1)) : "?"} ফুট</text>`;
  }).join("") + NORTH;
}
function drawLive() {
  if (cur() !== "size") return;
  // চারকোনা জমিতে কোনো ছবি নেই (লোকে ওটাকেই বাড়ির প্ল্যান ভাবে); বাকি আকারে পাশ চেনাতে শুধু জমির দাগ
  const plain = pad.shape === "rect" && !pad.bend;
  live.toggleAttribute("hidden", plain);
  $("#notplan").hidden = plain;
  $("#sides").classList.toggle("plain", plain);
  live.classList.toggle("edit", pad.bend && !pad.drawing);
  live.classList.toggle("drawing", pad.drawing);
  let pic, hand = "";
  const knob = (p, i, sel) => `<g class="knob${sel ? " on" : ""}" data-v="${i}"${pad.bend && !pad.drawing ? ` tabindex="0" role="button" aria-label="কোণ ${LET[i]}"` : ""} transform="translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})"><circle r="24" fill="transparent"/><circle class="dot" r="13"/><text class="p-t">${LET[i]}</text></g>`;
  if (pad.drawing) {
    view = DRAWVIEW;
    const Q = pad.dots.map((p) => px(view, p));
    let grid = "";
    for (let i = 1; i < 10; i++) grid += `M${i * 40} 0V400M0 ${i * 40}H400`;
    pic = `<path class="p-grid" d="${grid}"/><polyline class="p-line" points="${Q.map((q) => q.join()).join(" ")}"/>` + pad.dots.slice(1).map((p, i) => {
      const a = Q[i], b = Q[i + 1], r = upright((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI);
      return `<text class="p-t p-d" transform="translate(${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2}) rotate(${r})" y="-12">${bn(Math.round(Math.hypot(p[0] - pad.dots[i][0], p[1] - pad.dots[i][1])))} ফুট</text>`;
    }).join("") + NORTH;
    hand = Q.map((q, i) => knob(q, i, false)).join("");
  } else {
    if (!drag) view = fit(pad.P, 250);
    pic = plotPic();
    const Q = pad.P.map((p) => px(view, p));
    if (pad.bend && pad.P.length < MAXP) hand = Q.map((a, i) => { const b = Q[(i + 1) % Q.length]; return Math.hypot(a[0] - b[0], a[1] - b[1]) < 70 ? "" : `<g class="plus" data-m="${i}" transform="translate(${(a[0] + (b[0] - a[0]) * PLUS).toFixed(1)} ${(a[1] + (b[1] - a[1]) * PLUS).toFixed(1)})"><circle r="20" fill="transparent"/><circle class="dot" r="9"/><path d="M-4 0H4M0 -4V4"/></g>`; }).join("");
    hand += Q.map((q, i) => knob(q, i, i === pad.sel)).join("");
  }
  $(".pic", live).innerHTML = pic;
  if (drag) $(`[data-v="${drag.i}"]`, live).setAttribute("transform", `translate(${px(view, pad.P[drag.i]).join(" ")})`);
  else $(".hand", live).innerHTML = hand;

  const n = pad.dots.length;
  $("#sizeQ").textContent = pad.drawing ? "জমিটা এঁকে দাও" : pad.shape === "free" ? "মাপগুলো মিলিয়ে নাও" : "কোন পাশ কত ফুট?";
  $("#plotHint").textContent = pad.drawing
    ? ["নিচের ঘরে জমির একটা কোণে চাপ দাও। একটা ছোট ঘর মানে ১০ ফুট।", "এবার পরের কোণে চাপ দাও। এভাবে জমির চারপাশ ঘুরে এসো।", "সব কোণ হয়ে গেলে “আঁকা শেষ” চাপো।"][n >= 3 ? 2 : n ? 1 : 0]
    : pad.bend ? "কোণ ধরে টানলে আকার বদলায়। + চাপলে নতুন কোণ বসে।" : "কাছাকাছি লিখলেও হবে, পরে মিলিয়ে নেব।";
  $("#undo").hidden = !pad.drawing || !n;
  $("#done").hidden = !pad.drawing || n < 3;
  $("#del").hidden = pad.drawing || pad.sel < 0 || pad.P.length < 4;
  if (pad.sel >= 0) $("#del").textContent = `“${LET[pad.sel]}” কোণ মুছে দাও`;
  $("#redo").hidden = pad.drawing || pad.shape !== "free";
  $("#bend").hidden = pad.drawing || pad.bend || plain;
  $$("[data-sd]").forEach((e) => (e.textContent = sideDir(pad.P, +e.dataset.sd) + " দিক"));
  const known = !pad.drawing && pad.P.length && pad.touched.size === pad.P.length && pad.ok;
  $("#size").textContent = known ? `জমি প্রায় ${bn(Math.round(area(pad.P)).toLocaleString("en-IN"))} বর্গফুট, মানে ${bn((area(pad.P) / 720).toFixed(1))} কাঠা বা ${bn((area(pad.P) / 435.6).toFixed(1))} শতক।` : "";
}
const at = (e) => { const r = live.getBoundingClientRect(); return ft(view, [((e.clientX - r.left) * 400) / r.width, ((e.clientY - r.top) * 400) / r.height]).map(Math.round); };
function moved() { // টেনে বা তীর চেপে সরানোর পরে: নতুন আকার থেকে মাপ
  pad.base = pad.P; pad.ok = true;
  pad.want = sides(pad.P).map((d) => Math.max(1, Math.round(d)));
  pad.touched = new Set(pad.want.keys());
  pad.want.forEach((w, i) => { const el = $(`[data-side="${i}"]`); if (el) el.value = w; });
}
live.addEventListener("pointerdown", (e) => {
  const k = e.target.closest("[data-v]");
  if (!k || pad.drawing || !pad.bend) return;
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
  const m = e.target.closest("[data-m]");
  if (m && !pad.drawing) {
    const i = +m.dataset.m, a = pad.P[i], b = pad.P[(i + 1) % pad.P.length], P = [...pad.P];
    P.splice(i + 1, 0, [a[0] + (b[0] - a[0]) * PLUS, a[1] + (b[1] - a[1]) * PLUS]);
    reshape(P); pad.sel = i + 1;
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
  if (!k || !d || pad.drawing || !pad.bend) return;
  e.preventDefault();
  const i = +k.dataset.v;
  pad.sel = i;
  pad.P = pad.P.map((q, j) => (j === i ? [q[0] + d[0], q[1] + d[1]] : q));
  moved(); refresh();
  $(`[data-v="${i}"]`, live).focus();
});
// কোণ বাড়লে-কমলে আর বাছা আকারটা থাকে না
function reshape(P) { setShape(P, true); if (pad.shape !== "free") pad.shape = "own"; }
function finish() { setShape(pad.dots, true); fail(tangled(pad.P) ? "দাগগুলো একে অন্যের ওপর দিয়ে গেছে। কোণগুলো টেনে ঠিক করে নাও।" : ""); refresh(); }
$("#done").onclick = finish;
$("#undo").onclick = () => { pad.dots.pop(); refresh(); };
$("#redo").onclick = () => { pickShape("free"); fail(); refresh(); };
$("#bend").onclick = () => { pad.bend = true; refresh(); };
// মাপের পর্দায় এসে মত বদলালে: মাপ পরে দেবে, সোজা পরের প্রশ্ন
$("#dunno").onclick = () => { $("[name=how][value=wa]").checked = true; forward(); };
$("#del").onclick = () => { reshape(pad.P.filter((_, i) => i !== pad.sel)); refresh(); };
$("#sides").addEventListener("focusin", (e) => { hot = +e.target.dataset.side; drawLive(); });
$("#sides").addEventListener("focusout", () => { hot = -1; drawLive(); });

// ── প্রশ্ন বানানো ───────────────────────────
const opt = (type, name, v, title, small = "", pic = "") => `<label><input type="${type}" name="${name}" value="${v}"><span class="o">${pic}<span class="tx"><b>${title}</b>${small ? `<small>${small}</small>` : ""}</span><i class="mark" aria-hidden="true"></i></span></label>`;
const house = (n) => {
  let s = "";
  for (let i = 0; i < n; i++) { const y = 74 - i * 17; s += `<path class="h-w" d="M22 ${y - 15}h56v15H22z"/><path class="h-g" d="M${i ? 29 : 60} ${y - 11}h10v7h-10z${i ? `M61 ${y - 11}h10v7H61z` : ""}"/>${i ? "" : `<path class="h-d" d="M31 ${y - 12}h11v12H31z"/>`}<path class="h-t" d="M18 ${y - 18}h64v4H18z"/>`; }
  return `<svg class="ic" viewBox="0 0 100 84" aria-hidden="true">${s}<path class="h-s" d="M6 74h88"/></svg>`;
};
const plotIcon = (P) => {
  if (!P) return `<svg class="ic" viewBox="0 0 100 84" aria-hidden="true"><path class="h-p" stroke-dasharray="6 5" d="M20 62L30 18L66 12L84 44L58 70Z"/><path d="M58 70l22-26 8 7-22 26-11 4z" fill="#F6B62C" stroke="#1F2E38" stroke-width="2.500" stroke-linejoin="round"/></svg>`;
  const v = fit(P, 60);
  return `<svg class="ic" viewBox="0 0 100 84" aria-hidden="true"><polygon class="h-p" points="${P.map((p) => px(v, p)).map(([x, y]) => `${x - 150},${y - 158}`).join(" ")}"/></svg>`;
};
$("#floors").innerHTML = [1, 2, 3, 4].map((n) => opt("radio", "floors", n, FLOOR[n], "", house(n))).join("");
$("#future").innerHTML = [1, 2, 3, 4].map((n) => opt("radio", "future", n, FLOOR[n])).join("");
$("#counts").innerHTML = COUNTS.map(([id, name, v]) => `<div><span>${name}</span><span class="cnt"><button type="button" data-c="${id}" data-d="-1" aria-label="${name} কমাও">−</button><output id="c-${id}">${bn(v)}</output><button type="button" data-c="${id}" data-d="1" aria-label="${name} বাড়াও">+</button></span></div>`).join("");
$("#extras").innerHTML = EXTRAS.map(([id, n]) => opt("checkbox", "extra", id, n)).join("");
$("#how").innerHTML = Object.entries(HOW).map(([id, [n, t]]) => opt("radio", "how", id, n, t)).join("");
$("#shapes").innerHTML = Object.entries(SHAPES).map(([id, [n, P]]) => opt("radio", "shape", id, n, "", plotIcon(P))).join("");
$$("[data-dirs]").forEach((el) => {
  const n = el.dataset.dirs;
  el.innerHTML = Object.entries(DIR).map(([k, v]) => `<label class="d-${k}"><input type="radio" name="${n}" value="${k}"><b>${v}</b></label>`).join("")
    + `<svg class="mid" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="#fff" stroke="#1F2E38" stroke-width="3"/><path d="M50 12l11 38H39z" fill="#AF3A23"/><path d="M50 88l11-38H39z" fill="#C6CFD1"/></svg>`
    + `<label class="d-any"><input type="radio" name="${n}" value="any"><b>${el.dataset.any}</b></label>`;
});
$("#near").innerHTML = NEAR.map((x) => opt("checkbox", "near", x.id, x.name) + (x.side ? `<div class="which" id="m-${x.id}" hidden><p>জমির কোন দিকে? <small>জানলে বলো</small></p><div class="mini4" role="radiogroup" aria-label="${x.name} কোন দিকে">${Object.entries(DIR).map(([k, v]) => `<label><input type="radio" name="side-${x.id}" value="${k}"><b>${v}</b></label>`).join("")}</div></div>` : "")).join("");
$("#soil").innerHTML = opt("radio", "soil", "না", "না") + opt("radio", "soil", "হ্যাঁ, রিপোর্ট আছে", "হ্যাঁ, রিপোর্ট আছে");
$("#vastu").innerHTML = opt("radio", "vastu", "হ্যাঁ", "হ্যাঁ") + opt("radio", "vastu", "যতটা সম্ভব", "যতটা সম্ভব") + opt("radio", "vastu", "না", "দরকার নেই");
$("#adds").innerHTML = ADDONS.map((a) => opt("checkbox", "addon", a.id, a.name, a.line)).join("");

const counts = Object.fromEntries(COUNTS.map(([id, , v]) => [id, v]));
const floors = () => +val("floors") || 1;
const future = () => (floors() === 4 ? "4" : val("future"));
const picked = () => ADDONS.filter((a) => all("addon").includes(a.id));
const total = () => TIERS[floors()] + picked().reduce((n, a) => n + a.price, 0);

// ── কোন প্রশ্নের পরে কোনটা ───────────────────────────
const el = Object.fromEntries($$("[data-step]").map((s) => [s.dataset.step, s]));
const ids = Object.keys(el);
const skip = (id) => (id === "future" && floors() === 4) || ((id === "shape" || id === "size") && !!later());
const list = () => ids.filter((id) => !skip(id));
let at_ = 0; // ids-এর কত নম্বর
const cur = () => ids[at_];
const nextOf = () => ids.find((id, i) => i > at_ && !skip(id));
const prevOf = () => ids.findLast((id, i) => i < at_ && !skip(id));

function refresh() {
  const id = cur(), s = el[id], L = later();
  NEAR.forEach((x) => { if (x.side) $("#m-" + x.id).hidden = !all("near").includes(x.id); });
  COUNTS.forEach(([c, , , lo, hi]) => {
    $("#c-" + c).textContent = bn(counts[c]);
    $(`[data-c=${c}][data-d="-1"]`).disabled = counts[c] <= lo;
    $(`[data-c=${c}][data-d="1"]`).disabled = counts[c] >= hi;
  });
  // ভিত কখনো এখনকার তলার চেয়ে কম হতে পারে না
  $$("[name=future]").forEach((r) => {
    const n = +r.value;
    r.closest("label").hidden = n < floors();
    if (n < floors()) r.checked = false;
    $("b", r.parentElement).textContent = n === floors() ? FLOOR[n] + "ই থাকবে" : FLOOR[n] + " পর্যন্ত";
  });
  drawLive();
  $("#bill").innerHTML = `<div><span>ঘরের প্ল্যান আর স্ট্রাকচারাল ড্রয়িং, ${FLOOR[floors()]}</span><span>${rs(TIERS[floors()])}</span></div>${picked().map((a) => `<div><span>${a.name} <button type="button" data-rm="${a.id}" aria-label="${a.name} বাদ দাও">বাদ দাও</button></span><span>${rs(a.price)}</span></div>`).join("")}<div class="sum"><span>মোট</span><span>${rs(total())}</span></div>`;
  $("#when").innerHTML = L ? `${L[2]} মাপ পাওয়ার <b>২৪ ঘণ্টার মধ্যে</b> প্ল্যান চলে যাবে।` : "<b>২৪ ঘণ্টার মধ্যে</b> সব প্ল্যান তোমার WhatsApp-এ চলে যাবে।";
  if (id === "pay") $("#sum").innerHTML = Object.entries(details()).filter(([k]) => k !== "জমির নকশা").map(([k, v]) => `<div><dt>${k}</dt><dd></dd></div>`).join(""), $$("#sum dd").forEach((d, i) => (d.textContent = Object.entries(details()).filter(([k]) => k !== "জমির নকশা")[i][1]));

  // নিচের বোতাম: বাছার আগে "পরেরটা" থাকে না; কিছু না বাছলে বোতামেই লেখা "লাগবে না"
  const none = s.dataset.none && !$("input[type=checkbox]:checked", s);
  $("#next").hidden = ("pick" in s.dataset && !$("input:checked", s)) || (id === "size" && pad.drawing);
  $("#next").textContent = id === "pay" ? `অর্ডার করো, ${rs(total())}` : none ? s.dataset.none : "পরেরটা";
  save();
}

// উত্তরগুলো এই ট্যাবে রেখে দেয়, পাতা রিফ্রেশ হলেও হারায় না
function save() {
  try { sessionStorage.setItem("sl_bari2", JSON.stringify({ counts, pad: { ...pad, touched: [...pad.touched] }, v: [...new FormData(f)].filter(([k]) => k !== "agree") })); } catch {}
}
function restore() {
  let d;
  try { d = JSON.parse(sessionStorage.getItem("sl_bari2")); } catch {}
  if (!d?.v) return;
  Object.assign(counts, d.counts);
  Object.assign(pad, d.pad, { touched: new Set(d.pad.touched) });
  sideRows();
  d.v.forEach(([k, v]) => $$(`[name="${k}"]`, f).forEach((x) => {
    if (x.type === "radio" || x.type === "checkbox") { if (x.value === v) x.checked = true; } else x.value = v;
  }));
  if (val("budget") || val("note")) $("#more").open = true;
}

const digits = (s) => s.replace(/[০-৯]/g, (d) => "০১২৩৪৫৬৭৮৯".indexOf(d)).replace(/\D/g, "").replace(/^(?:91|0)(?=\d{10}$)/, "");
function problem() {
  const id = cur();
  if (id === "size") {
    if (pad.drawing) return ["সব কোণ বসিয়ে “আঁকা শেষ” চাপো।", "#undo"];
    const bad = pad.want.findIndex((w, i) => !pad.touched.has(i) || !(w >= 1 && w <= 1000));
    if (bad >= 0) return [`${sideDir(pad.P, bad)} দিকের মাপটা ফুটে লেখো।`, `[data-side="${bad}"]`];
    if (!pad.ok) return ["এই মাপে পাশগুলো জোড়া লাগছে না। একটা পাশ বাকি সবগুলোর যোগফলের চেয়ে বড় হয়ে গেছে, আবার মিলিয়ে দেখো।", "[data-side]"];
    if (tangled(pad.P)) return ["জমির দাগ একে অন্যের ওপর দিয়ে গেছে। কোণ টেনে ঠিক করো।", "[data-side]"];
    if (area(pad.P) < 100) return ["জমিটা খুব ছোট দেখাচ্ছে। মাপগুলো আবার দেখো।", "[data-side]"];
  }
  if (id === "who") {
    if (val("name").trim().length < 2) return ["তোমার নাম লেখো।", "[name=name]"];
    if (!/^[6-9]\d{9}$/.test(digits(val("wa")))) return ["১০ সংখ্যার WhatsApp নম্বর লেখো। প্ল্যান এই নম্বরেই যাবে।", "[name=wa]"];
    if (val("place").trim().length < 3) return ["বাড়ি কোথায় হবে, জায়গার নাম আর জেলা লেখো।", "[name=place]"];
  }
  if (id === "pay" && !val("agree")) return ["অর্ডারের আগে “তথ্যগুলো ঠিক আছে” ঘরে টিক দাও।", "[name=agree]"];
}
function fail(msg) { const e = $("#err"); e.textContent = msg || ""; e.hidden = !msg; }

function show(id, focus = true) {
  at_ = ids.indexOf(id);
  ids.forEach((x) => (el[x].hidden = x !== id));
  const L = list();
  $("#tape").style.width = `${((L.indexOf(id) + 1) / L.length) * 100}%`;
  $$("#parts li").forEach((li, i) => { li.className = i === +el[id].dataset.part ? "on" : i < +el[id].dataset.part ? "ok" : ""; });
  $("#back").textContent = prevOf() ? "আগেরটা" : "ফিরে যাও";
  fail(); refresh();
  scrollTo(0, 0);
  const l = $("legend", el[id]); l.tabIndex = -1;
  if (focus) l.focus({ preventScroll: true });
}
const forward = () => { const id = nextOf(); history.pushState({ q: id, n: (history.state?.n || 0) + 1 }, ""); show(id); };
$("#back").onclick = () => {
  if (history.state?.n) return history.back();
  const id = prevOf();
  if (!id) return void (location.href = $("#exit").href);
  history.replaceState({ q: id, n: 0 }, ""); show(id);
};
addEventListener("popstate", (e) => {
  clearTimeout(jump);
  let id = ids.includes(e.state?.q) ? e.state.q : ids[0];
  if (skip(id)) { at_ = ids.indexOf(id); id = prevOf(); }
  show(id);
});

// admin → অর্ডার-এ ঠিক এভাবেই দেখা যায়
function details() {
  const L = later(), name = (id) => EXTRAS.find((x) => x[0] === id)[1];
  const d = {
    "নাম": val("name").trim(), "WhatsApp": digits(val("wa")), "জায়গা": val("place").trim(),
    ...(L ? { "জমির মাপ": L[3] } : {
      "জমি": `${pad.P.length} কোণ, প্রায় ${Math.round(area(pad.P))} বর্গফুট`,
      "জমির পাশ": pad.want.map((w, i) => `${LET[i]}-${LET[(i + 1) % pad.P.length]} ${w} ফুট (${sideDir(pad.P, i)})`).join(", "),
      "জমির নকশা": toText(pad.P),   // admin এটা থেকে ছবি আঁকে
    }),
    "রাস্তা": DIR[val("road")] || "পরে জানাব", "বাড়ির মুখ": DIR[val("face")] || "আমরা ঠিক করব",
    "চারপাশ": NEAR.filter((x) => all("near").includes(x.id)).map((x) => x.name + (DIR[val("side-" + x.id)] ? ` (${DIR[val("side-" + x.id)]})` : "")).join(", ") || "কিছু নেই",
    "মাটি পরীক্ষা": val("soil"),
    "এখন কত তলা": String(floors()), "ভিত কত তলার": future(),
    "শোবার ঘর": String(counts.bed), "বাথরুম": String(counts.bath), "রান্নাঘর": String(counts.kitchen),
    "আর চাই": all("extra").map(name).join(", ") || "কিছু না",
    "বাস্তু": val("vastu"), "বাজেট": val("budget") || "ঠিক হয়নি",
  };
  if (val("note").trim()) d["আরও কথা"] = val("note").trim();
  return d;
}

f.addEventListener("submit", async (e) => {
  e.preventDefault();
  if ($("#next").hidden) return;
  clearTimeout(jump);
  const p = problem();
  if (p) { fail(p[0]); const x = $(p[1], f); x.focus({ preventScroll: true }); x.scrollIntoView({ block: "center" }); return; }
  fail();
  if (cur() !== "pay") return forward();
  // মাঝের কোনো প্রশ্ন বাদ পড়ে থাকলে (যেমন Back চেপে কিছু বদলালে) সেখানে ফেরত
  const gap = list().find((id) => ("pick" in el[id].dataset && !$("input:checked", el[id])) || (id === "size" && (pad.drawing || pad.touched.size !== pad.P.length)));
  if (gap) { history.pushState({ q: gap, n: (history.state?.n || 0) + 1 }, ""); show(gap); return fail("এই উত্তরটা বাকি আছে।"); }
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
  if (!ok) fail("পেমেন্ট এখন খোলা গেল না, কোনো টাকা কাটেনি। একটু পরে আবার চেষ্টা করো, নয়তো WhatsApp-এ জানাও।");
});

// একটা-বাছো প্রশ্ন: আঙুল বা মাউসে বাছলেই পরেরটা (কিবোর্ডের তীরে নয়, তাতে detail = 0)
let jump = 0;
f.addEventListener("click", (e) => {
  const rm = e.target.closest("[data-rm]");
  if (rm) { $(`[name=addon][value=${rm.dataset.rm}]`).checked = false; return refresh(); }
  const b = e.target.closest("[data-c]");
  if (b) {
    const [, , , lo, hi] = COUNTS.find(([id]) => id === b.dataset.c);
    counts[b.dataset.c] = Math.min(hi, Math.max(lo, counts[b.dataset.c] + +b.dataset.d));
    return refresh();
  }
  if (e.target.type === "radio" && e.detail && "pick" in el[cur()].dataset) {
    clearTimeout(jump);
    jump = setTimeout(forward, 260);
  }
});
f.addEventListener("input", (e) => {
  if (e.target.name === "shape") pickShape(e.target.value);
  if (e.target.dataset.side) { delete e.target.dataset.auto; typeSide(+e.target.dataset.side, +e.target.value); }
  fail(); refresh();
});

restore();
{
  const q = history.state?.q, id = ids.includes(q) && !skip(q) ? q : ids[0];
  if (id !== q) history.replaceState({ q: id, n: 0 }, "");
  show(id, false);
}

// সার্ভারের আসল দাম
shopCall("price", { product: PRODUCT }).then((p) => {
  if (p.tiers) TIERS = p.tiers;
  ADDONS.forEach((a) => { if (p.addons?.[a.id]) a.price = p.addons[a.id].price; });
  refresh();
}).catch(() => {});
