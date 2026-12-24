// bio.html — admin-এ সাজানো লিংকগুলো দেখায় (প্রথমে বড় কার্ড, তারপর "অন্যান্য")
import { CONFIG } from "./config.js?v=202612241122";
import { COLORS, DEFAULT_BIO, cleanUrl } from "./bio-links.js?v=202612241122";

const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const store = (v) => {
  try {
    if (v) localStorage.setItem("sus-bio", JSON.stringify(v));
    return JSON.parse(localStorage.getItem("sus-bio"));
  } catch { return null; }
};

// ভারতের বাইরে? (barir-plan.html-এর মতোই নিয়ম; টেস্ট: ?bd=1)
function abroad() {
  if (/[?&]bd=[12]\b/.test(location.search)) return true;
  try {
    const g = localStorage.getItem("sus-geo");
    if (g) return g !== "IN";
  } catch {}
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  return !!tz && !/^Asia\/(Kolkata|Calcutta)$/.test(tz) && !/^(UTC|Etc\/)/.test(tz);
}

// নেট ধীর হলে ২ সেকেন্ডের বেশি অপেক্ষা নয়: আগের বারের তালিকা, নইলে ডিফল্ট
async function load() {
  try {
    const r = await fetch(`${CONFIG.supabaseUrl}/rest/v1/settings?key=eq.bio&select=value`, {
      headers: { apikey: CONFIG.supabaseAnonKey },
      signal: AbortSignal.timeout?.(2000),
    });
    if (!r.ok) throw new Error(r.status);
    const v = (await r.json())[0]?.value;
    if (Array.isArray(v?.links)) return store(v) || v;
    return DEFAULT_BIO;
  } catch {
    return store() || DEFAULT_BIO;
  }
}

const arrow = `<svg class="go" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M12.5 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const card = (l) => `
  <a class="card c-${l.color in COLORS ? l.color : "merun"}${l.img ? "" : " noimg"}" href="${esc(l.url)}">
    <span class="txt"><h2>${esc(l.title)}</h2>${l.sub ? `<span class="sub">${esc(l.sub)}</span>` : ""}${arrow}</span>
    ${l.img ? `<img src="${esc(l.img)}" alt="" width="420" height="420">` : ""}
  </a>`;
const small = (l) => `
  <a class="line" href="${esc(l.url)}"><span><h3>${esc(l.title)}</h3>${l.sub ? `<span class="sub">${esc(l.sub)}</span>` : ""}</span>${arrow}</a>`;

const out = abroad();
const links = (await load()).links
  .map((l) => ({ ...l, url: cleanUrl(l.url) }))
  .filter((l) => l.on && l.title && l.url && !(l.india && out));
const big = links.filter((l) => l.big), rest = links.filter((l) => !l.big);
document.getElementById("big").innerHTML = big.map(card).join("");
document.getElementById("rest").innerHTML = rest.map(small).join("");
document.getElementById("restBox").hidden = !rest.length;
