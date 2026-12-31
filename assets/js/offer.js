// ভারতের বাইরের ভিজিটর: অফার → ১৫ মিনিট → স্ক্রিনশট → ডাউনলোড (WhatsApp লাগে না)
// পাতায় থাকে: <div class="of" id="offer" data-id="takar-khata" data-name="টাকার খাতা"></div>, আর <html>-এ class "geo-of" + data-cc="BD"
// ১৫ মিনিট গোনে সার্ভার (shop function: cpa_start / cpa_state / cpa_open), তাই পাতা বন্ধ করলে বা ঘড়ি বদলালে কিছু হয় না।
// স্ক্রিনশট কোথাও পাঠানো হয় না, ব্রাউজারেই থাকে। অফার সত্যি শেষ হলে AdBlueMedia-র postback আসে, পাতায় "খবর এসেছে" দেখায়।
import { shopCall, rememberToken } from "./shop.js?v=202612311231";

const LINK = (o, claim, cc) => `https://hop.hoprly.com/a?p=o0J7HFH2uk6UN1e&o=${o}&s1=${claim}&s2=${cc}`;
// cc: শুধু এই দেশগুলোয় চলে (না থাকলে পাতার সব ১৪টা দেশে)
const OFFERS = [
  { id: "f0J6q20z5RAPKYG", name: "Diamond Tap", cc: ["BD"], text: "মণিটায় চাপ দাও, তারপর ছোট সার্ভেটা শেষ করো।" },
  { id: "f0J6oYJvj8N5gCy", name: "Lucky Scanner", text: "ভাগ্য নিয়ে কয়েকটা মজার প্রশ্ন, শেষ পর্যন্ত উত্তর দাও।" },
];

const box = document.getElementById("offer");
const root = document.documentElement;
if (box && root.classList.contains("geo-of")) run();

function run() {
  const cc = root.dataset.cc || "BD";
  const { id: product, name } = box.dataset;
  const list = OFFERS.filter((o) => !o.cc || o.cc.includes(cc));
  const two = list.length > 1;
  const bn = (n) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]);
  const KEY = "sl_offer:" + product;
  let S = {};
  try { S = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
  S.opened ||= [];

  // ── কোন ব্রাউজারে খোলা (thanks.html-এর মতোই) ──
  const UA = navigator.userAgent || "";
  const IOS = /iPhone|iPad|iPod/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  const ANDROID = /Android/i.test(UA) && !IOS;
  const APP = /Instagram/i.test(UA) ? "Instagram-এর" : /FBAN|FBAV|FB_IAB|FBIOS|FB4A/i.test(UA) ? "Facebook-এর" : /Messenger/i.test(UA) ? "Messenger-এর"
    : /Snapchat|Line\/|Twitter|TikTok|musical_ly|Bytedance/i.test(UA) || (ANDROID && /; wv\)/.test(UA)) ? "এই অ্যাপের" : "";
  const BR = IOS ? "Safari" : "Chrome";

  document.head.insertAdjacentHTML("beforeend", `<style>
#offer{text-align:left}#offer h1,#offer .in{text-align:center}
#offer .st{border-top:1px solid var(--line,#eadfca);padding:20px 0 18px}#offer .st.off{opacity:.5}
#offer h2{font-size:23px;line-height:1.3;margin:0 0 8px;display:flex;gap:12px;align-items:baseline}#offer h2 i{font-style:normal;color:var(--lal,#B8322A);font-size:27px;line-height:1;flex:none}
#offer p,#offer li{font-size:18px;line-height:1.5}#offer p{margin:0 0 12px}#offer ol{display:block;margin:0 0 14px;padding:0 0 0 24px;list-style:decimal}#offer ol li{display:list-item;border:0;padding:0 0 6px}
#offer .btn{display:flex;width:100%;margin:0;border:0;font:inherit;font-weight:700;font-size:20px;cursor:pointer;justify-content:center;text-align:center}#offer .btn:disabled{opacity:.5;cursor:not-allowed}
#offer .o{border:2px solid var(--line,#eadfca);border-radius:12px;padding:16px;margin-bottom:12px;background:#fff}#offer .o b{display:block;font-size:20px;line-height:1.3}#offer .o p{margin:2px 0 12px}#offer .o.ok{border-color:#1F7A50}#offer .o.ok .btn{background:#1F7A50;color:#fff;box-shadow:none}
#offer .ck{text-align:center;background:#3E2228;color:#fff;border-radius:12px;padding:18px 16px 16px}#offer .ck strong{display:block;font-size:52px;line-height:1.1;font-variant-numeric:tabular-nums}#offer .ck p{margin:6px 0 0}#offer .ck .br{height:8px;border-radius:9px;background:rgba(255,255,255,.2);margin-top:12px;overflow:hidden}#offer .ck .br i{display:block;height:100%;width:0;background:#F6B62C}
#offer .ss{display:grid;grid-template-columns:${two ? "1fr 1fr" : "1fr"};gap:12px;margin-bottom:14px}#offer label{position:relative;display:grid;place-items:center;text-align:center;min-height:150px;border:2px dashed var(--soft,#6f5f58);border-radius:12px;background:#fff;padding:12px;font-size:17px;font-weight:600;line-height:1.35;cursor:pointer;overflow:hidden}#offer label input{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer;font-size:0}#offer label:focus-within{outline:3px solid #F6B62C}#offer label img{width:100%;height:170px;object-fit:cover;object-position:top;margin:0 0 8px;border-radius:6px;box-shadow:none}#offer label.ok{border:2px solid #1F7A50}
#offer .er{color:#A32018;background:#fbe9e6;border-radius:10px;padding:10px 14px;margin:12px 0 0}#offer .er:empty{display:none}#offer .nt{font-size:16px;color:var(--soft,#6f5f58);margin:8px 0 0}#offer .cp{background:none;border:0;font:inherit;font-size:16px;text-decoration:underline;color:inherit;padding:10px 0;cursor:pointer}
</style>`);

  const top = `<h1>তোমার দেশ থেকে ${name} পেতে টাকা লাগবে না</h1><p class="in">ভারতের বাইরে থেকে টাকা নেওয়ার ব্যবস্থা আমাদের নেই। তাই টাকার বদলে ${two ? "২টো" : "১টা"} ছোট অফার শেষ করতে হয়।</p>`;
  const nt = `<p class="nt">জেনে রাখো: অফার${two ? "গুলো" : "টা"} অন্য কোম্পানির, আর তুমি শেষ করলে আমরা একটা ছোট কমিশন পাই। তোমার দেওয়া তথ্য যাবে ওদের কাছে, তাই ওদের শর্ত পড়ে নিও। বয়স ১৮-র কম হলে কোরো না। কার্ড, ব্যাংক, পাসওয়ার্ড বা টাকা চাইলে দিও না, পাতাটা বন্ধ করে দাও।</p>`;

  if (APP && !/[?&]br=1\b/.test(location.search)) {
    const dots = IOS ? "⋯" : "⋮";
    const intent = `intent://${location.host}${location.pathname}${location.search}#Intent;scheme=https;package=com.android.chrome;end`;
    box.innerHTML = top + `<div class="st"><h2><i>১</i>আগে এই পাতাটা ${BR}-এ খোলো</h2><p>${APP} ভেতরে ফাইল নামে না।</p>
      <ol><li>ওপরে ডান দিকের কোণে তিনটে ডট <b>${dots}</b> চাপো।</li><li><b>“Open in external browser”</b> চাপো। কারও ফোনে লেখা থাকে “Open in ${BR}”।</li></ol>
      ${ANDROID ? `<a class="btn" href="${intent}">এক চাপে Chrome-এ খোলো</a>` : ""}<button class="cp" type="button">লিঙ্ক কপি করো, তারপর ${BR}-এ পেস্ট করো</button></div>
      <div class="st off"><h2><i>২</i>অফার</h2><p style="margin:0">${BR}-এ খুললে এখানে অফার আসবে।</p></div>`;
    box.querySelector(".cp").onclick = async (e) => {
      try { await navigator.clipboard.writeText(location.href); e.target.textContent = "কপি হয়েছে ✓"; } catch { e.target.textContent = location.href; }
    };
    return;
  }

  box.innerHTML = top + `
    <div class="st"><h2><i>১</i>${two ? "২টো অফারই শেষ করো" : "অফারটা শেষ করো"}</h2><p>নিজের ঠিক তথ্য দিয়ে শেষ পর্যন্ত যাও। ${two ? "প্রতিটার" : ""} শেষ পাতার একটা স্ক্রিনশট রাখো, তারপর এই পাতায় ফিরে এসো।</p>
      ${list.map((o, i) => `<div class="o" data-o="${o.id}"><b>${two ? `অফার ${bn(i + 1)}: ` : ""}${o.name}</b><p>${o.text}</p><button class="btn" type="button">অফারটা খোলো</button></div>`).join("")}<div class="er" id="ofE" role="alert"></div></div>
    <div class="st" id="ofT"><h2><i>২</i>১৫ মিনিট অপেক্ষা করো</h2><div class="ck"><strong id="ofC">১৫:০০</strong><p id="ofM">প্রথম অফারটা খুললেই সময় গোনা শুরু হবে।</p><div class="br"><i></i></div></div></div>
    <div class="st" id="ofS"><h2><i>৩</i>${two ? "২টো স্ক্রিনশট" : "স্ক্রিনশটটা"} দাও, ডাউনলোড শুরু</h2><div class="ss">${list.map((o) => `<label><input type="file" accept="image/*"><span>+ ${o.name}-এর স্ক্রিনশট</span></label>`).join("")}</div>
      <button class="btn" type="button" id="ofB" disabled></button><div class="er" id="ofE2" role="alert"></div><p class="nt">স্ক্রিনশট তোমার ফোনেই থাকে, কোথাও পাঠানো হয় না।</p></div>${nt}`;

  const $ = (i) => document.getElementById(i);
  const files = list.map(() => null);
  let end = 0, done = [], busy = false, asked = 0;
  const left = () => (end ? Math.max(0, Math.ceil((end - Date.now()) / 1000)) : -1);

  function paint() {
    const n = left(), openAll = list.every((o) => S.opened.includes(o.id)), all = files.every(Boolean);
    list.forEach((o) => {
      const el = box.querySelector(`[data-o="${o.id}"]`), was = S.opened.includes(o.id);
      el.classList.toggle("ok", was);
      el.querySelector("button").textContent = was ? "✓ আবার খোলো" : "অফারটা খোলো";
    });
    if (n >= 0) {
      $("ofC").textContent = bn(`${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`);
      box.querySelector(".br i").style.width = (100 - n / 9) + "%";
      const news = done.length ? `✓ ${done.join(" আর ")}-এর খবর এসে গেছে।` : "";
      $("ofM").textContent = n ? (news || "অফার শেষের খবর এলো কি না দেখা হচ্ছে।") + " সময় শেষ না হলে ডাউনলোড খুলবে না।" : "সময় শেষ। এবার নিচে স্ক্রিনশট দাও।";
    }
    const b = $("ofB");
    b.disabled = busy || n !== 0 || !all || !openAll;
    b.textContent = busy ? "ডাউনলোড খুলছে…" : n < 0 || !openAll ? (two ? "আগে ২টো অফারই খোলো" : "আগে অফারটা খোলো") : n ? `আর ${bn(Math.ceil(n / 60))} মিনিট পরে খুলবে` : !all ? (two ? "২টো স্ক্রিনশট বাছো" : "স্ক্রিনশটটা বাছো") : "জমা দাও, ডাউনলোড শুরু করো";
  }

  const go = (token) => { S.token = token; save(); rememberToken(token, name); location.href = `thanks.html?t=${token}&dl=1`; };
  const reset = () => { S = { opened: [] }; end = 0; done = []; save(); };

  async function sync() {
    if (!S.claim) return;
    asked = Date.now();
    try {
      const r = await shopCall("cpa_state", { claim: S.claim });
      end = Date.now() + r.left * 1000; done = r.done || [];
    } catch (e) { if (["not_found", "missing"].includes(e.code)) reset(); }
    paint();
  }

  let starting = null;
  const start = () => (starting ||= shopCall("cpa_start", { product, self: true, tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "" })
    .then((r) => { S.claim = r.claim; end = Date.now() + r.left * 1000; save(); })
    .finally(() => (starting = null)));

  list.forEach((o) => {
    box.querySelector(`[data-o="${o.id}"] button`).onclick = async () => {
      $("ofE").textContent = "";
      const w = window.open("", "_blank");   // চাপার মুহূর্তেই খুলতে হয়, নইলে ব্রাউজার আটকায়
      try {
        if (!S.claim) await start();
        const url = LINK(o.id, S.claim, cc);
        if (!S.opened.includes(o.id)) S.opened.push(o.id);
        save(); paint();
        if (w) { w.opener = null; w.location.replace(url); } else location.href = url;
      } catch (e) {
        w?.close();
        $("ofE").textContent = e.code === "cpa_country" ? "এই ব্যবস্থাটা শুধু ভারতের বাইরের জন্য। তোমার ফোনের সময় ভারতের দেখাচ্ছে।" : "এখন খোলা গেল না। নেট দেখে আবার চাপো।";
      }
    };
  });

  box.querySelectorAll("label").forEach((lb, i) => {
    lb.querySelector("input").onchange = (e) => {
      const f = e.target.files[0], er = $("ofE2");
      er.textContent = "";
      if (!f) return;
      if (!/^image\//.test(f.type)) { er.textContent = "একটা ছবি বাছো, অন্য ফাইল চলবে না।"; return; }
      if (files.some((x, j) => x && j !== i && x.size === f.size && x.name === f.name)) { er.textContent = "একই ছবি দুবার দিয়েছ। অন্য অফারের স্ক্রিনশটটা বাছো।"; return; }
      files[i] = f;
      lb.classList.add("ok");
      const im = lb.querySelector("img") || lb.insertBefore(new Image(), lb.querySelector("span"));
      im.alt = ""; im.src = URL.createObjectURL(f);
      lb.querySelector("span").textContent = "✓ " + list[i].name;
      paint();
    };
  });

  $("ofB").onclick = async () => {
    busy = true; $("ofE2").textContent = ""; paint();
    try { go((await shopCall("cpa_open", { claim: S.claim })).token); }
    catch (e) {
      busy = false;
      $("ofE2").textContent = e.code === "wait" ? "আর একটু বাকি। সময় শেষ হলেই খুলবে।" : "এখন খোলা গেল না। নেট দেখে আবার চাপো।";
      sync();
    }
  };

  if (S.token) $("ofE2").insertAdjacentHTML("beforebegin", `<p style="margin:12px 0 0;text-align:center"><a href="thanks.html?t=${S.token}">আগেই খুলেছ? ডাউনলোডের পাতায় যাও</a></p>`);
  paint(); sync();
  setInterval(() => { if (end) paint(); if (S.claim && end && left() > 0 && !document.hidden && Date.now() - asked > 45000) sync(); }, 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - asked > 5000) sync(); });
}
