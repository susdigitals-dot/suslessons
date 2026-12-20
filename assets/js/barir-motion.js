// বাড়ির প্ল্যান পাতার মোশন (টাকার খাতার ধাঁচে):
//   ১. স্ক্রল করলে ইট উড়ে এসে বাড়ি ওঠে (#othe)   ২. মাটির নিচে ইট-কর্ণিক ভাসে (.fly)   ৩. চোখের সামনে এলে একবার নড়ে (.mv → .in)
// prefers-reduced-motion থাকলে কিছুই নড়ে না, বাড়িটা তৈরি অবস্থায় দেখায়।
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const calm = document.documentElement.classList.contains("calm");
const rnd = (i) => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
const clamp = (x) => Math.max(0, Math.min(1, x)), part = (p, a, b) => clamp((p - a) / (b - a));
const ease = (t) => 1 - (1 - t) ** 3, drop = (t) => (t < 0.75 ? (t / 0.75) ** 2 : 1 - Math.sin(((t - 0.75) / 0.25) * Math.PI) * 0.04);

// ── ১. বাড়ি ওঠা ───────────────────────────
// মাটি y = 330; দেওয়াল x 60–340, y 150–330; ইট ৯ সারি × ৭টা, জানালা আর দরজার জায়গা ফাঁকা
const STAGES = [
  [0, "প্রথমে কাগজে", "ফুটকি দাগটাই প্ল্যান। কোথায় কী বসবে, সব আগে থেকে ঠিক।"],
  [0.1, "ভিত", "মাটি বুঝে কতটা গভীর, কত তলার ভার নেবে, প্ল্যানে লেখা।"],
  [0.24, "কলাম আর রড", "কোন কলামে কটা রড, তালিকা মিলিয়ে বসে।"],
  [0.36, "গাঁথনি", "দরজা-জানালার ফাঁক প্রথম দিনেই ঠিক জায়গায়। পরে ভাঙতে হয় না।"],
  [0.72, "ছাদ", "তার আর জলের পাইপ ঢালাইয়ের আগেই বসে গেছে।"],
  [0.86, "তোমার বাড়ি", "যেমনটা কাগজে দেখেছিলে, ঠিক তেমন।"],
];
const sec = $("#othe"), svg = $("#otheS"), bricks = [];
const inGap = (r, c) => ((c === 1 || c === 2) && r >= 3 && r <= 5) || (c === 5 && r >= 4);
let html = "";
for (let r = 8; r >= 0; r--) for (let c = 0; c < 7; c++) if (!inGap(r, c)) {
  const i = bricks.length, n = (8 - r) * 7 + c, side = c < 3 || (c === 3 && r % 2) ? -1 : 1;
  bricks.push({ x: 60 + c * 40, y: 150 + r * 20, s: 0.34 + (n / 62) * 0.3, side, a: rnd(i), b: rnd(i + 40), turn: (rnd(i + 80) - 0.5) * 540 });
  html += `<rect class="bk" width="40" height="20" fill="${["#B5492F", "#A8402A", "#C05A3C"][i % 3]}"/>`;
}
$("#bks").innerHTML = html;
const bk = [...$("#bks").children], foot = [...$("#oFoot").children], col = [...$("#oCol").children], pop = [...$("#oWin").children];
let shown = -1;
function draw(p) {
  foot.forEach((e, i) => { const t = ease(part(p, 0.08 + i * 0.03, 0.18 + i * 0.03)); e.style.transform = `translateY(${(1 - t) * 60}px)`; e.style.opacity = t; });
  col.forEach((e, i) => (e.style.transform = `scaleY(${ease(part(p, 0.22 + i * 0.03, 0.32 + i * 0.03))})`));
  bricks.forEach((b, i) => {
    const t = part(p, b.s, b.s + 0.1), u = 1 - ease(t);
    bk[i].style.opacity = t > 0 ? 1 : 0;
    bk[i].setAttribute("transform", `translate(${(b.x + b.side * u * (230 + b.a * 160)).toFixed(1)} ${(b.y - Math.sin(u * Math.PI * 0.8) * (50 + b.b * 110) + u * 60).toFixed(1)}) rotate(${(u * b.turn).toFixed(1)} 20 10)`);
  });
  const s = part(p, 0.7, 0.8);
  $("#oSlab").style.transform = `translateY(${(drop(s) - 1) * 260}px)`; $("#oSlab").style.opacity = s > 0 ? 1 : 0;
  $("#oPaint").style.clipPath = `inset(0 ${(1 - part(p, 0.8, 0.92)) * 100}% 0 0)`;
  pop.forEach((e, i) => { const t = part(p, 0.8 + i * 0.04, 0.86 + i * 0.04); e.style.transform = `scale(${t <= 0 ? 0 : 1 + Math.sin(t * Math.PI) * 0.14 - (1 - t) * 0.6})`; });
  const k = part(p, 0.9, 0.98);
  $("#oTank").style.transform = `translateY(${(drop(k) - 1) * 260}px)`; $("#oTank").style.opacity = k > 0 ? 1 : 0;
  $("#oPlan").style.opacity = 1 - part(p, 0.84, 0.92);
  $("#oBar").style.transform = `scaleX(${p})`;
  const n = STAGES.findLastIndex((x) => p >= x[0]);
  if (n !== shown) {
    shown = n;
    const box = $("#oSay");
    box.innerHTML = `<b>${STAGES[n][1]}</b><p>${STAGES[n][2]}</p>`;
    box.classList.remove("sw"); void box.offsetWidth; box.classList.add("sw");
  }
}

if (calm) draw(1);
else {
  document.documentElement.classList.add("mo");
  sec.classList.add("go");
  let cur = -1, run = false;
  const goal = () => { const b = sec.getBoundingClientRect(); return b.height < innerHeight * 1.6 ? clamp((innerHeight * 0.8 - b.top) / (b.height * 0.9)) : clamp((innerHeight * 0.35 - b.top) / (b.height - innerHeight * 0.85)); };
  const tick = () => {
    const g = goal();
    cur = cur < 0 ? g : cur + (g - cur) * 0.16;
    if (Math.abs(g - cur) < 0.0008) cur = g;
    draw(cur);
    if (cur !== g) requestAnimationFrame(tick); else run = false;
  };
  // ── ২. ভাসা জিনিস ───────────────────────────
  const fly = $(".fly"), bits = [...fly.children];
  const onScroll = () => {
    const q = fly.parentElement.getBoundingClientRect(), b = sec.getBoundingClientRect();
    if (q.bottom > -200 && q.top < innerHeight + 200) {
      const y = Math.max(0, innerHeight - q.top) - 200;
      bits.forEach((e, i) => { const k = 0.12 + rnd(i + 20) * 0.28; e.style.transform = `translateY(${(-y * k).toFixed(1)}px) rotate(${((rnd(i) - 0.5) * 60 + y * k * 0.35 * (i % 2 ? 1 : -1)).toFixed(1)}deg)`; });
    }
    if (!run && b.top < innerHeight && b.bottom > 0) { run = true; requestAnimationFrame(tick); }
  };
  draw(goal()); onScroll();
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);

  // ── ৩. চোখের সামনে এলে ───────────────────────────
  const seen = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); seen.unobserve(e.target); } }), { threshold: 0.18, rootMargin: "0px 0px -8% 0px" });
  $$(".five li,.list li,.sheet,.get .free2,.not,.order h2,.under h2,.get h2,.ask h2,.ask details").forEach((e) => {
    // শিরোনাম নিজে clip হলে observer তাকে দেখতে পায় না, তাই ভেতরের span-টা ঢাকা থাকে
    if (e.tagName === "H2") e.innerHTML = `<span>${e.innerHTML}</span>`;
    e.classList.add("mv"); seen.observe(e);
  });
  $$("#sample .p-room,#sample .p-col").forEach((e, i) => e.style.setProperty("--i", i));
}
