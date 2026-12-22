// বাড়ির প্ল্যান পাতার মোশন (টাকার খাতার ধাঁচে):
//   ১. মাটির নিচে ইট-কর্ণিক ভাসে (.fly)   ২. চোখের সামনে এলে একবার নড়ে (.mv → .in)
// prefers-reduced-motion থাকলে কিছুই নড়ে না।
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const calm = document.documentElement.classList.contains("calm");
const rnd = (i) => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };

if (!calm) {
  document.documentElement.classList.add("mo");
  // ── ১. ভাসা জিনিস ───────────────────────────
  const fly = $(".fly"), bits = [...fly.children];
  const onScroll = () => {
    const q = fly.parentElement.getBoundingClientRect();
    if (q.bottom > -200 && q.top < innerHeight + 200) {
      const y = Math.max(0, innerHeight - q.top) - 200;
      bits.forEach((e, i) => { const k = 0.12 + rnd(i + 20) * 0.28; e.style.transform = `translateY(${(-y * k).toFixed(1)}px) rotate(${((rnd(i) - 0.5) * 60 + y * k * 0.35 * (i % 2 ? 1 : -1)).toFixed(1)}deg)`; });
    }
  };
  onScroll();
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);

  // ── ২. চোখের সামনে এলে ───────────────────────────
  const seen = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); seen.unobserve(e.target); } }), { threshold: 0.18, rootMargin: "0px 0px -8% 0px" });
  $$(".five li,.list li,.sheet,.get .free2,.not,.how3 h2,.under h2,.get h2,.ask h2,.ask details").forEach((e) => {
    // শিরোনাম নিজে clip হলে observer তাকে দেখতে পায় না, তাই ভেতরের span-টা ঢাকা থাকে
    if (e.tagName === "H2") e.innerHTML = `<span>${e.innerHTML}</span>`;
    e.classList.add("mv"); seen.observe(e);
  });
  $$("#sample .p-room,#sample .p-col").forEach((e, i) => e.style.setProperty("--i", i));
}
