// sus.lessons admin — গল্প, স্লাইড গল্প, বই আর সেটিংস লেখার জায়গা
import { CONFIG } from "../assets/js/config.js?v=202612311231";
import { SEED } from "../assets/js/seed.js?v=202612311231";
import { live, sb } from "../assets/js/data.js?v=202612311231";
import { $, $$, esc, avatar, wordmark, toast, KINDS, price } from "../assets/js/ui.js?v=202612311231";
import { COLORS, DEFAULT_BIO, cleanUrl } from "../assets/js/bio-links.js?v=202612311231";
import { fit, fromText, plotParts, px, LET, NORTH, area, sides, sideDir } from "../assets/js/plot.js?v=202612311231";

const app = $("#app");
let user = null;
let view = "dashboard";
let liveCh = null;

// সাইটের relative পাথ (assets/…) admin ফোল্ডার থেকে দেখাতে ../ লাগে
const src = (u = "") => (!u || /^(https?:|data:|blob:)/.test(u) ? u : "../" + u);
const slugify = (s = "") =>
  s.toLowerCase().replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-").replace(/-+/g, "-").slice(0, 60);

if (!live) setupNeeded();
else init();

// ── Supabase connect নেই ───────────────────────────
function setupNeeded() {
  app.innerHTML = `
    <div class="login"><div class="login-card">
      ${avatar(64)}
      <h1>${wordmark()}</h1>
      <p>Admin প্যানেল চালু করতে Supabase connect করতে হবে।</p>
      <div class="notice">
        ১. Supabase-এ <code>supabase/schema.sql</code> ফাইলটা SQL Editor-এ Run করো।<br>
        ২. <code>assets/js/config.js</code>-এ Project URL আর anon key বসাও।<br>
        ৩. Authentication → Users → নিজের ইমেইল দিয়ে user বানাও।
      </div>
      <p style="margin-top:18px"><a class="section-link" href="../index.html">← সাইটে ফিরুন</a></p>
    </div></div>`;
}

// ── লগইন ───────────────────────────
async function init() {
  const { data } = await sb.auth.getSession();
  user = data.session?.user || null;
  sb.auth.onAuthStateChange((_e, s) => {
    const next = s?.user || null;
    if ((next && next.id) !== (user && user.id)) {
      user = next;
      route();
    }
  });
  route();
}

async function route() {
  if (!user) return login();
  const { data } = await sb.from("admins").select("email").limit(1);
  if (!data?.length) return notAdmin();
  shell();
}

function login() {
  app.innerHTML = `
    <div class="login"><div class="login-card">
      ${avatar(64)}
      <h1>${wordmark()}</h1>
      <p>Admin প্যানেলে ঢুকুন</p>
      <form id="loginForm">
        <label class="field"><span>ইমেইল</span><input type="email" name="email" required autocomplete="username"></label>
        <label class="field"><span>পাসওয়ার্ড</span><input type="password" name="password" autocomplete="current-password"></label>
        <button class="btn btn-maroon" type="submit">লগইন</button>
        <div class="or">অথবা</div>
        <button class="btn btn-ghost" type="button" id="magic">ইমেইলে লগইন লিংক পাঠাও</button>
      </form>
    </div></div>`;
  const f = $("#loginForm");
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const { email, password } = Object.fromEntries(new FormData(f));
    if (!password) return toast("পাসওয়ার্ড দাও, অথবা লগইন লিংক নাও");
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) toast("লগইন হলো না: " + error.message);
  });
  $("#magic").addEventListener("click", async () => {
    const email = f.email.value.trim();
    if (!email) return toast("আগে ইমেইল লেখো");
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.href, shouldCreateUser: false } });
    toast(error ? "পাঠানো গেল না: " + error.message : "ইমেইল দেখো — লগইন লিংক পাঠানো হয়েছে ✓");
  });
}

function notAdmin() {
  app.innerHTML = `
    <div class="login"><div class="login-card">
      ${avatar(64)}
      <h1>অনুমতি নেই</h1>
      <p><b>${esc(user.email)}</b> এই সাইটের admin না।</p>
      <div class="notice">Supabase SQL Editor-এ চালাও:<br><code>insert into admins (email) values ('${esc(user.email)}');</code></div>
      <p style="margin-top:18px"><button class="btn btn-ghost" id="out">লগআউট</button></p>
    </div></div>`;
  $("#out").onclick = () => sb.auth.signOut();
}

// ── মূল লেআউট ───────────────────────────
function shell() {
  app.innerHTML = `
    <div class="shell">
      <aside class="side">
        <div class="brand">${avatar(34)}${wordmark()}</div>
        <button data-view="dashboard">📊 ড্যাশবোর্ড</button>
        <button data-view="stories">📝 গল্প</button>
        <button data-view="books">📚 বই</button>
        <button data-view="products">🛍️ দোকান</button>
        <button data-view="bio">🔗 Bio লিংক</button>
        <button data-view="messages">📩 মেসেজ</button>
        <button data-view="bd">🇧🇩 BD খাতা</button>
        <button data-view="orders">🧾 অর্ডার</button>
        <button data-view="prices">💰 দাম</button>
        <button data-view="donations">☕ চা</button>
        <button data-view="settings">⚙️ সেটিংস</button>
        <a href="../index.html" target="_blank">↗ সাইট দেখুন</a>
        <div class="grow"></div>
        <small>${esc(user.email)}</small>
        <button id="logout">লগআউট</button>
      </aside>
      <main class="main" id="main"></main>
    </div>`;
  $$(".side [data-view]").forEach((b) => (b.onclick = () => go(b.dataset.view)));
  $("#logout").onclick = () => sb.auth.signOut();
  // এই ব্রাউজার থেকে নিজের ভিজিট আর গোনা হবে না
  try { localStorage.setItem("sus-notrack", "1"); } catch {}
  go(view);
}

function go(v) {
  view = v;
  if (liveCh) sb.removeChannel(liveCh), (liveCh = null);
  $$(".side [data-view]").forEach((b) => b.setAttribute("aria-current", b.dataset.view === v));
  ({ dashboard, stories: storiesList, books: booksList, products: productsList, bio: bioForm, messages: messagesList, bd: bdList, orders: ordersList, prices: priceForm, donations: donationsList, settings: settingsForm })[v]();
}

const main = () => $("#main");

// ── ড্যাশবোর্ড: লাইভ ভিজিটর, ভিউ, লিংক ক্লিক ───────────────────────────
const num = (n) => Number(n || 0).toLocaleString("bn-IN");
// ব্রাউজারের টাইমজোন → দেশ (পুরোনো ডেটায় tz নেই; অর্ডারে ফোন নম্বরের +880/+91 দিয়েও বোঝা যায়)
function country(tz = "", contact = "") {
  if (tz === "Asia/Dhaka" || /^\+?880/.test(contact)) return "bd";
  if (tz === "Asia/Kolkata" || tz === "Asia/Calcutta" || /^\+?91\d{10}$/.test(contact)) return "in";
  return tz ? "other" : "unknown";
}
const COUNTRY_NAME = { in: "🇮🇳 ভারত", bd: "🇧🇩 বাংলাদেশ", other: "🌐 অন্য দেশ", unknown: "অজানা (আগের ডেটা)" };
const pageName = (p = "") => decodeURIComponent(p).replace(/^\//, "") || "হোম";

async function dashboard(days = Number(sessionStorage.getItem("dash-days")) || 7) {
  main().innerHTML = `
    <div class="top">
      <h1>ড্যাশবোর্ড</h1>
      <div class="acts">
        <select class="input" id="days" style="width:auto">
          ${[[1, "আজ (২৪ ঘণ্টা)"], [7, "গত ৭ দিন"], [30, "গত ৩০ দিন"], [90, "গত ৯০ দিন"]]
            .map(([d, l]) => `<option value="${d}"${d === days ? " selected" : ""}>${l}</option>`).join("")}
        </select>
        <button class="btn btn-ghost btn-sm" id="reload">↻ রিফ্রেশ</button>
      </div>
    </div>
    <div class="live-card">
      <span class="live-dot"></span>
      <div><b id="liveNum">…</b> জন এখন সাইটে আছে</div>
      <ul class="live-pages" id="livePages"></ul>
    </div>
    <div id="stats"><div class="skeleton"></div></div>`;
  $("#days").onchange = (e) => {
    sessionStorage.setItem("dash-days", e.target.value);
    go("dashboard");
  };
  $("#reload").onclick = () => go("dashboard");

  // লাইভ ভিজিটর — সাইটের প্রতিটা খোলা ট্যাব "live" চ্যানেলে presence পাঠায় (track.js)
  // presence key না দিলে Supabase এই চ্যানেলে ভিজিটরের তালিকা পাঠায় না
  liveCh = sb.channel("live", { config: { presence: { key: "admin-" + Math.random().toString(36).slice(2, 8), enabled: true } } });
  liveCh.on("presence", { event: "sync" }, () => {
    const people = Object.values(liveCh.presenceState()).map((x) => x[0]).filter((x) => x?.path);
    const byPage = {};
    people.forEach((x) => (byPage[x.path] = (byPage[x.path] || 0) + 1));
    if (!$("#liveNum")) return;
    $("#liveNum").textContent = num(people.length);
    $("#livePages").innerHTML = Object.entries(byPage)
      .sort((a, b) => b[1] - a[1])
      .map(([p, n]) => `<li><span>${esc(pageName(p))}</span><b>${num(n)}</b></li>`).join("");
  }).subscribe((s) => {
    // নিজে একবার track না করলে Supabase অনেক সময় তালিকা পাঠায় না; path নেই বলে admin গোনা হয় না
    if (s === "SUBSCRIBED") liveCh?.track({ admin: true });
  });

  const [{ data: st, error }, { data: recent }] = await Promise.all([
    sb.rpc("event_stats", { p_days: days }),
    sb.from("events").select("label,href,path,created_at").eq("kind", "click").order("created_at", { ascending: false }).limit(25),
  ]);
  if (!$("#stats")) return;
  if (error) {
    $("#stats").innerHTML = `<div class="notice">ডেটা আনা গেল না (${esc(error.message)})।<br>
      Supabase SQL Editor-এ আবার <code>supabase/schema.sql</code> Run করো — নতুন <code>events</code> টেবিলটা তৈরি হবে।</div>`;
    return;
  }
  const max = Math.max(1, ...st.daily.map((d) => d.views));
  const list = (rows, cell) =>
    rows.length ? `<ol class="rank">${rows.map((r) => `<li>${cell(r)}<b>${num(r.n)}</b></li>`).join("")}</ol>` : `<p class="empty">এখনো কিছু নেই</p>`;
  const when = (t) => new Date(t).toLocaleString("bn-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

  $("#stats").innerHTML = `
    <div class="kpis">
      <div class="kpi"><span>পেজ ভিউ</span><b>${num(st.views)}</b></div>
      <div class="kpi"><span>ভিজিটর</span><b>${num(st.visitors)}</b></div>
      <div class="kpi"><span>লিংক ক্লিক</span><b>${num(st.clicks)}</b></div>
    </div>
    ${st.daily.length > 1 ? `<div class="panel"><h2>দিন অনুযায়ী ভিউ</h2><div class="bars">
      ${st.daily.map((d) => `<div class="bar" title="${esc(d.d)} · ${d.views} ভিউ · ${d.clicks} ক্লিক"><i style="height:${(d.views / max) * 100}%"></i><small>${esc(d.d.slice(8))}</small></div>`).join("")}
    </div></div>` : ""}
    <div class="panel"><h2>কোন লিংকে কতজন ক্লিক করেছে</h2>
      ${list(st.top_links, (r) => `<span><b>${esc(r.label || "—")}</b><a href="${esc(r.href)}" target="_blank" rel="noopener">${esc(r.href.replace(/^https?:\/\//, ""))}</a></span>`)}
    </div>
    ${countryPanel(st.countries || [])}
    <div class="grid2">
      <div class="panel"><h2>সবচেয়ে বেশি দেখা পেজ</h2>${list(st.top_pages, (r) => `<span>${esc(pageName(r.path))}</span>`)}</div>
      <div class="panel"><h2>কোথা থেকে এসেছে</h2>${list(st.top_refs, (r) => `<span>${esc(r.ref)}</span>`)}</div>
    </div>
    <div class="panel"><h2>সাম্প্রতিক ক্লিক</h2>
      ${recent?.length ? `<ol class="rank recent">${recent.map((r) => `<li><span><b>${esc(r.label || "—")}</b><small>${esc(pageName(r.path))} থেকে</small></span><small>${when(r.created_at)}</small></li>`).join("")}</ol>` : `<p class="empty">এখনো কিছু নেই</p>`}
    </div>`;
}

// ── গল্পের তালিকা ───────────────────────────
async function storiesList() {
  main().innerHTML = `<div class="skeleton"></div>`;
  const { data, error } = await sb.from("stories").select("id,slug,title,type,published,published_at,cover_url").order("published_at", { ascending: false });
  if (error) return fail(error);
  main().innerHTML = `
    <div class="top">
      <h1>গল্প</h1>
      <div class="acts">
        <label class="btn btn-gold btn-sm" title="JSON ফাইল থেকে গল্প আনো — সব অপ্রকাশিত অবস্থায় আসবে">ড্রাফট ইমপোর্ট<input type="file" id="importDrafts" accept=".json,application/json" hidden></label>
        <button class="btn btn-ghost btn-sm" id="pasteToggle" title="ফাইল বাছা না গেলে (যেমন অ্যাপের ভেতরের ব্রাউজারে) JSON পেস্ট করে আনো">পেস্ট ইমপোর্ট</button>
        <button class="btn btn-maroon btn-sm" data-new>+ নতুন গল্প</button>
      </div>
    </div>
    <div class="form" id="pasteBox" style="display:none">
      <label class="field"><span>drafts.py-র বানানো JSON পেস্ট করো — অথবা তার পাথ, যেমন /_drafts/batch2.json (লোকাল সার্ভারে)</span><textarea id="pasteJson" rows="6" placeholder="[ { &quot;slug&quot;: …, &quot;title&quot;: …, &quot;body&quot;: … } ]"></textarea></label>
      <div class="savebar"><button class="btn btn-gold" type="button" id="pasteGo">ইমপোর্ট করো</button></div>
    </div>
    ${data.length ? "" : `<div class="mode-banner">এখনো কোনো গল্প নেই। <button class="btn btn-gold btn-sm" id="importSeed">নমুনা গল্প আর বই ইমপোর্ট করো</button></div>`}
    <div class="table">${data.map((s) => row(s, "story")).join("") || `<p class="empty">খালি</p>`}</div>`;
  $$("[data-new]").forEach((b) => (b.onclick = () => storyForm({})));
  $("#importSeed")?.addEventListener("click", importSeed);
  $("#importDrafts")?.addEventListener("change", importDrafts);
  $("#pasteToggle").onclick = () => ($("#pasteBox").style.display = $("#pasteBox").style.display ? "" : "none");
  $("#pasteGo").onclick = async () => {
    // JSON, নয়তো একটা পাথ/লিংক (যেমন লোকাল সার্ভারে /_drafts/batch2.json)
    let text = $("#pasteJson").value.trim();
    if (/^(\/|https?:)/.test(text)) {
      try {
        const r = await fetch(text, { cache: "no-store" });
        if (!r.ok) throw new Error(r.status);
        text = await r.text();
      } catch (err) {
        return toast("ফাইলটা আনা গেল না: " + err.message);
      }
    }
    const list = parseList(text);
    // পেস্ট করাটাই সম্মতি — আলাদা confirm নেই
    if (list) importList(list, { ask: false });
  };
  bindRows("stories", storyForm);
}

function row(x, kind) {
  const img = x.cover_url;
  const pub = x.published;
  const view = { story: "../story.html?s=", book: "../book.html?b=", product: "../product.html?p=" }[kind] + encodeURIComponent(x.slug);
  return `
    <div class="row">
      ${img ? `<img src="${esc(src(img))}" alt="">` : `<div class="ph"></div>`}
      <div>
        <h3>${esc((x.title || "").replace(/==|\*\*/g, ""))}</h3>
        <div class="sub">
          ${kind === "story" && pub && x.published_at && pubDate(x.published_at) > new Date()
            ? `<span class="status off">নির্ধারিত · ${esc(showWhen(x.published_at))}</span>`
            : `<span class="status ${pub ? "on" : "off"}">${pub ? "প্রকাশিত" : "খসড়া"}</span>`}
          ${kind === "story" ? `${x.type === "slides" ? `<span class="status off">স্লাইড — সাইটে দেখায় না</span>` : ""}<span>${esc(showWhen(x.published_at))}</span>`
            : kind === "product" ? `<span>${esc(KINDS[x.kind] || "")}</span><span>${x.kind === "affiliate" && !x.price ? "affiliate" : price(x.price)}</span>${x.buy_url ? "" : `<span class="status off">কেনার লিংক নেই</span>`}`
            : `<span>${esc(x.author || "")}</span>`}
          <span>/${esc(x.slug)}</span>
        </div>
      </div>
      <div class="acts">
        <a class="btn btn-ghost btn-sm" href="${view}" target="_blank">দেখুন</a>
        <button class="btn btn-maroon btn-sm" data-edit="${x.id}">এডিট</button>
      </div>
      <div class="acts"><button class="btn btn-danger btn-sm" data-del="${x.id}">মুছুন</button></div>
    </div>`;
}

function bindRows(table, form) {
  $$("[data-edit]", main()).forEach((b) =>
    (b.onclick = async () => {
      const { data, error } = await sb.from(table).select("*").eq("id", b.dataset.edit).single();
      if (error) return fail(error);
      form(data);
    })
  );
  $$("[data-del]", main()).forEach((b) =>
    (b.onclick = async () => {
      if (!confirm("সত্যিই মুছে ফেলবে? এটা আর ফেরত আনা যাবে না।")) return;
      const { error } = await sb.from(table).delete().eq("id", b.dataset.del);
      if (error) return fail(error);
      toast("মুছে ফেলা হলো");
      go(view);
    })
  );
}

// ── গল্প এডিটর ───────────────────────────
async function storyForm(s = {}) {
  const { data: books } = await sb.from("books").select("slug,title").order("sort");
  main().innerHTML = `
    <div class="top">
      <h1>${s.id ? "গল্প এডিট" : "নতুন গল্প"}</h1>
      <button class="btn btn-ghost btn-sm" id="back">← তালিকায় ফিরুন</button>
    </div>
    <form class="form" id="f">
      <div class="grid2">
        <label class="field"><span>Slug (লিংকের নাম, ইংরেজিতে)</span><input type="text" name="slug" value="${esc(s.slug || "")}" placeholder="boro-biye-boro-dhar"><small>ফাঁকা রাখলে নিজে থেকে তৈরি হবে</small></label>
      </div>
      <label class="field"><span>শিরোনাম</span><input type="text" name="title" required value="${esc(s.title || "")}"><small><code>==শব্দ==</code> দিলে কমলা হাইলাইট হয়</small></label>
      <label class="field"><span>ছোট বিবরণ (কার্ডে দেখায়)</span><textarea name="excerpt">${esc(s.excerpt || "")}</textarea></label>
      <label class="field"><span>শেষ লাইন — আসল শিক্ষা</span><input type="text" name="last_line" value="${esc(s.last_line || "")}"><small>মেরুন এন্ড কার্ডে বড় করে দেখায়। ১–৩টা শব্দ <code>==এভাবে==</code> হাইলাইট করো।</small></label>
      ${uploadField("cover_url", "কভার ছবি (রিল/ভিডিওর স্ক্রিনশট দিও না)", s.cover_url, "covers")}
      <div class="grid2">
        <label class="field"><span>কোন বই থেকে</span>
          <select name="book_slug"><option value="">— কোনোটা না —</option>${(books || []).map((b) => `<option value="${esc(b.slug)}"${b.slug === s.book_slug ? " selected" : ""}>${esc(b.title)}</option>`).join("")}</select>
        </label>
        <label class="field"><span>LAW নম্বর (থাকলে)</span><input type="text" name="law" value="${esc(s.law || "")}" placeholder="04"></label>
      </div>
      <label class="field"><span>ট্যাগ (কমা দিয়ে)</span><input type="text" name="tags" value="${esc((s.tags || []).join(", "))}" placeholder="পরিবার, বাবা"></label>

      <div>
        <label class="field"><span>গল্প</span><textarea class="body" name="body">${esc(s.body || "")}</textarea></label>
        <div class="help" style="margin-top:10px">
          <code>## শিরোনাম</code> · <code>@বাবা: “কথা”</code> কথোপকথন · <code>&gt; লাইন</code> গাঢ় কার্ড ·
          <code>• আজ</code> সময় · <code>~ তিন মাস আগে</code> ফ্ল্যাশব্যাক · <code>![কথা](ছবির-লিংক)</code> ছবি ·
          <code>==শব্দ==</code> হাইলাইট · <code>**শব্দ**</code> মোটা · <code>---</code> বিভাজক · ফাঁকা লাইন = নতুন অনুচ্ছেদ
        </div>
      </div>


      <div class="grid2">
        <label class="field"><span>প্রকাশের তারিখ ও সময়</span><input type="datetime-local" name="published_at" value="${esc(localInput(s.published_at || new Date().toISOString()))}"></label>
        <label class="check" style="align-self:end;padding-bottom:12px"><input type="checkbox" name="published" ${s.published ? "checked" : ""}> প্রকাশ করো (না দিলে খসড়া)</label>
      </div>
      <div class="savebar">
        ${s.slug ? `<a class="btn btn-ghost" href="../story.html?s=${encodeURIComponent(s.slug)}" target="_blank">দেখুন ↗</a>` : ""}
        <button class="btn btn-maroon" type="submit">💾 সেভ করো</button>
      </div>
    </form>`;

  const f = $("#f");
  $("#back").onclick = () => go("stories");
  bindForm(f);

  f.onsubmit = async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f));
    const rec = {
      type: "blog",
      title: v.title.trim(),
      slug: slugify(v.slug) || slugify(v.title) || "story-" + Date.now().toString(36),
      excerpt: v.excerpt.trim(),
      last_line: v.last_line.trim(),
      cover_url: v.cover_url.trim(),
      book_slug: v.book_slug || null,
      law: v.law.trim(),
      tags: v.tags.split(/[,،]/).map((t) => t.trim()).filter(Boolean),
      body: v.body || "",
      slides: [],
      published: !!v.published,
      published_at: v.published_at ? new Date(v.published_at).toISOString() : null,
    };
    await save("stories", s.id, rec, (saved) => storyForm(saved));
  };
}


// ── বইয়ের তালিকা ───────────────────────────
async function booksList() {
  main().innerHTML = `<div class="skeleton"></div>`;
  const { data, error } = await sb.from("books").select("id,slug,title,author,published,cover_url").order("sort");
  if (error) return fail(error);
  main().innerHTML = `
    <div class="top"><h1>বই</h1><button class="btn btn-maroon btn-sm" id="new">+ নতুন বই</button></div>
    <div class="table">${data.map((b) => row(b, "book")).join("") || `<p class="empty">এখনো কোনো বই নেই</p>`}</div>`;
  $("#new").onclick = () => bookForm({ published: true });
  bindRows("books", bookForm);
}

async function bookForm(b = {}) {
  main().innerHTML = `
    <div class="top"><h1>${b.id ? "বই এডিট" : "নতুন বই"}</h1><button class="btn btn-ghost btn-sm" id="back">← তালিকায় ফিরুন</button></div>
    <form class="form" id="f">
      <div class="grid2">
        <label class="field"><span>বইয়ের নাম (ইংরেজি)</span><input type="text" name="title" required value="${esc(b.title || "")}"></label>
        <label class="field"><span>বাংলা নাম</span><input type="text" name="title_bn" value="${esc(b.title_bn || "")}"></label>
        <label class="field"><span>লেখক</span><input type="text" name="author" value="${esc(b.author || "")}"></label>
        <label class="field"><span>Slug</span><input type="text" name="slug" value="${esc(b.slug || "")}" placeholder="48-laws-of-power"></label>
      </div>
      <label class="field"><span>হুক লাইন</span><input type="text" name="hook" value="${esc(b.hook || "")}" placeholder="ভালো মানুষ হয়ে ==বারবার ঠকছেন?=="></label>
      <label class="field"><span>বিবরণ</span><textarea name="description">${esc(b.description || "")}</textarea></label>
      ${uploadField("cover_url", "কভার ছবি (ফাঁকা রাখলে আমাদের মেরুন মলাট দেখাবে)", b.cover_url, "books")}

      <div class="field"><span>Laws / মূল শিক্ষা</span><small>বইয়ের পাতায় আর “আজকের বই”-তে ৩টা দেখায়</small></div>
      <div class="repeat" id="laws" style="--cols:80px 1fr 1.3fr">${(b.laws || []).map(lawItem).join("")}</div>
      <button type="button" class="btn btn-ghost btn-sm add" id="addLaw">+ Law যোগ করো</button>

      <div class="field"><span>কেনার লিংক (affiliate)</span><small>Amazon affiliate লিংক</small></div>
      <div class="repeat" id="aff" style="--cols:160px 1fr">${(b.affiliate || []).map(affItem).join("")}</div>
      <button type="button" class="btn btn-ghost btn-sm add" id="addAff">+ লিংক যোগ করো</button>

      ${uploadField("pdf_url", "ফ্রি PDF (থাকলে বিনামূল্যে ডাউনলোড বোতাম দেখাবে)", b.pdf_url, "pdf", "application/pdf")}
      <div class="grid2">
        <label class="field"><span>ক্রম (ছোট সংখ্যা আগে)</span><input type="number" name="sort" value="${esc(b.sort ?? 100)}"></label>
        <div style="display:grid;gap:10px;align-self:end">
          <label class="check"><input type="checkbox" name="featured" ${b.featured ? "checked" : ""}> “আজকের বই” হিসেবে হোমপেজে দেখাও</label>
          <label class="check"><input type="checkbox" name="published" ${b.published ? "checked" : ""}> প্রকাশ করো</label>
        </div>
      </div>
      <div class="savebar">
        ${b.slug ? `<a class="btn btn-ghost" href="../book.html?b=${encodeURIComponent(b.slug)}" target="_blank">দেখুন ↗</a>` : ""}
        <button class="btn btn-maroon" type="submit">💾 সেভ করো</button>
      </div>
    </form>`;
  const f = $("#f");
  $("#back").onclick = () => go("books");
  $("#addLaw").onclick = () => $("#laws").insertAdjacentHTML("beforeend", lawItem({}));
  $("#addAff").onclick = () => $("#aff").insertAdjacentHTML("beforeend", affItem({}));
  bindForm(f);

  f.onsubmit = async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f));
    const rows = (sel, keys) => $$(`${sel} .rep-item`).map((el) => Object.fromEntries(keys.map((k) => [k, $(`[data-k="${k}"]`, el).value.trim()])));
    const rec = {
      title: v.title.trim(),
      title_bn: v.title_bn.trim(),
      author: v.author.trim(),
      slug: slugify(v.slug) || slugify(v.title) || "book-" + Date.now().toString(36),
      hook: v.hook.trim(),
      description: v.description.trim(),
      cover_url: v.cover_url.trim(),
      laws: rows("#laws", ["no", "name", "line"]).filter((l) => l.name || l.line),
      affiliate: rows("#aff", ["store", "url"]).filter((a) => a.url),
      pdf_url: v.pdf_url.trim(),
      sort: Number(v.sort) || 100,
      featured: !!v.featured,
      published: !!v.published,
    };
    // “আজকের বই” একটাই থাকবে
    if (rec.featured) await sb.from("books").update({ featured: false }).neq("slug", rec.slug);
    await save("books", b.id, rec, (saved) => bookForm(saved));
  };
}

const lawItem = (l = {}) => `
  <div class="rep-item">
    <input type="text" data-k="no" value="${esc(l.no || "")}" placeholder="04" class="input">
    <input type="text" data-k="name" value="${esc(l.name || "")}" placeholder="Always Say Less Than Necessary" class="input">
    <input type="text" data-k="line" value="${esc(l.line || "")}" placeholder="বাংলায় এক লাইনে" class="input">
    <button type="button" class="x" data-remove aria-label="মুছুন">✕</button>
  </div>`;

const affItem = (a = {}) => `
  <div class="rep-item">
    <input type="text" data-k="store" value="${esc(a.store || "")}" placeholder="Amazon" class="input">
    <input type="url" data-k="url" value="${esc(a.url || "")}" placeholder="https://amzn.to/…" class="input">
    <button type="button" class="x" data-remove aria-label="মুছুন">✕</button>
  </div>`;

// ── দোকান: বিক্রির জিনিস আর affiliate ───────────────────────────
// ফিচার বই (কঠিন কথা বলার ৫০টা প্রশ্ন) DB-তে নেই, সাইটের কোডে আছে (assets/js/kothin.js)।
// ডাউনলোড গোনা হয় track.js-এর ক্লিক থেকে: সরাসরি PDF লিংক, আর FB/Insta-তে WhatsApp-এর লিংক (তার ভেতরেও PDF-এর ঠিকানা থাকে)
const FEATURE_PDF = "kothin-kotha-50-proshno.pdf";

async function featureDownloads() {
  const base = () => sb.from("events").select("id", { count: "exact", head: true }).eq("kind", "click").ilike("href", `%${FEATURE_PDF}%`);
  const week = new Date(Date.now() - 7 * 864e5).toISOString();
  const day = new Date(Date.now() - 864e5).toISOString();
  const [all, wa, w, d] = await Promise.all([
    base(),
    base().ilike("href", "%wa.me%"),
    base().gte("created_at", week),
    base().gte("created_at", day),
  ]);
  if (all.error) return `<p class="empty">ডাউনলোডের হিসাব আনা গেল না (${esc(all.error.message)})</p>`;
  return `
    <div class="kpis kpis-4">
      <div class="kpi"><span>মোট ডাউনলোড</span><b>${num(all.count)}</b></div>
      <div class="kpi"><span>WhatsApp দিয়ে (FB/Insta)</span><b>${num(wa.count)}</b></div>
      <div class="kpi"><span>গত ৭ দিনে</span><b>${num(w.count)}</b></div>
      <div class="kpi"><span>আজ (২৪ ঘণ্টা)</span><b>${num(d.count)}</b></div>
    </div>`;
}

async function productsList() {
  main().innerHTML = `<div class="skeleton"></div>`;
  const [{ data, error }, dl] = await Promise.all([
    sb.from("products").select("id,slug,title,kind,price,buy_url,published,cover_url").order("sort"),
    featureDownloads(),
  ]);
  if (error) return fail(error, true);
  main().innerHTML = `
    <div class="top">
      <h1>দোকান</h1>
      <div class="acts">
        <button class="btn btn-ghost btn-sm" data-new="affiliate">+ affiliate জিনিস</button>
        <button class="btn btn-maroon btn-sm" data-new="ebook">+ নতুন প্রোডাক্ট</button>
      </div>
    </div>
    <div class="notice" style="margin-bottom:18px">
      পেমেন্ট আর ফাইল পাঠানো হয় <b>কেনার লিংক</b>-এর প্ল্যাটফর্মে — Razorpay Payment Page, Instamojo, Cosmofeed বা Gumroad-এ প্রোডাক্ট বানিয়ে
      PDF আপলোড করো, তারপর সেই লিংকটা এখানে বসাও। ক্রেতা টাকা দিলেই ইমেইলে ফাইল পেয়ে যাবে।
    </div>
    <div class="panel">
      <h2>ফিচার বই · Free e-Books পাতায়</h2>
      <div class="row row-feature">
        <div class="ph"></div>
        <div>
          <h3>কঠিন কথা বলার ৫০টা প্রশ্ন</h3>
          <div class="sub"><span class="status on">প্রকাশিত</span><span>e-Book · Free PDF</span><span>/${esc(FEATURE_PDF)}</span></div>
        </div>
        <div class="acts"><a class="btn btn-ghost btn-sm" href="../free#kothin-kotha" target="_blank">দেখুন</a></div>
      </div>
      ${dl}
      <small class="hint">এই বইটা সাইটের কোডে বসানো, তাই এখান থেকে এডিট হয় না। শুধু আসল সাইটের (${esc(new URL(CONFIG.siteUrl).hostname)}) ডাউনলোড গোনা হয়, admin-এর নিজেরটা নয়।</small>
    </div>
    <h2 class="section-h">অন্য প্রোডাক্ট</h2>
    <div class="table">${data.map((p) => row(p, "product")).join("") || `<p class="empty">এখনো অন্য কোনো প্রোডাক্ট নেই — ওপরের বোতাম দিয়ে যোগ করো</p>`}</div>`;
  $$("[data-new]").forEach((b) => (b.onclick = () => productForm({ kind: b.dataset.new, published: true })));
  bindRows("products", productForm);
}

async function productForm(p = {}) {
  const aff = p.kind === "affiliate";
  main().innerHTML = `
    <div class="top"><h1>${p.id ? "প্রোডাক্ট এডিট" : aff ? "নতুন affiliate জিনিস" : "নতুন প্রোডাক্ট"}</h1><button class="btn btn-ghost btn-sm" id="back">← তালিকায় ফিরুন</button></div>
    <form class="form" id="f">
      <div class="grid2">
        <label class="field"><span>ধরন</span>
          <select name="kind">${Object.entries(KINDS).map(([k, l]) => `<option value="${k}"${k === p.kind ? " selected" : ""}>${l}${k === "affiliate" ? " (অন্যের দোকানের লিংক)" : ""}</option>`).join("")}</select>
        </label>
        <label class="field"><span>Slug</span><input type="text" name="slug" value="${esc(p.slug || "")}" placeholder="48-laws-notes"><small>ফাঁকা রাখলে নিজে থেকে তৈরি হবে</small></label>
      </div>
      <label class="field"><span>নাম</span><input type="text" name="title" required value="${esc(p.title || "")}" placeholder="৪৮ নিয়মের বাংলা নোটস"></label>
      <label class="field"><span>এক লাইনে (কার্ডে দেখায়)</span><input type="text" name="subtitle" value="${esc(p.subtitle || "")}" placeholder="পুরো বইটা ==৪০ পাতায়==, বাংলায়"></label>
      <label class="field"><span>বিবরণ</span><textarea name="description" rows="6">${esc(p.description || "")}</textarea><small>ফাঁকা লাইন = নতুন অনুচ্ছেদ · <code>==শব্দ==</code> হাইলাইট · <code>**শব্দ**</code> মোটা</small></label>
      ${uploadField("cover_url", "কভার ছবি (৪:৫; ফাঁকা রাখলে মেরুন মলাট)", p.cover_url, "products")}
      <div class="grid2">
        <label class="field"><span>দাম (₹)</span><input type="number" name="price" min="0" value="${esc(p.price ?? 0)}"><small>০ = ফ্রি · affiliate-এ ০ দিলে দাম দেখাবে না</small></label>
        <label class="field"><span>আসল দাম (₹, কেটে দেখাবে)</span><input type="number" name="mrp" min="0" value="${esc(p.mrp ?? 0)}"><small>ছাড় না থাকলে ০</small></label>
        <label class="field"><span>ফরম্যাট</span><input type="text" name="format" value="${esc(p.format || "")}" placeholder="PDF · ৪২ পাতা · বাংলা"></label>
        <label class="field"><span>দোকানের নাম (affiliate হলে)</span><input type="text" name="store" value="${esc(p.store || "")}" placeholder="Amazon"></label>
      </div>
      <label class="field"><span>কেনার লিংক</span><input type="url" name="buy_url" value="${esc(p.buy_url || "")}" placeholder="https://rzp.io/l/… অথবা https://amzn.to/…"><small>নিজের জিনিস: Razorpay / Instamojo / Cosmofeed / Gumroad-এর পেমেন্ট লিংক · affiliate: দোকানের affiliate লিংক</small></label>
      ${uploadField("preview_url", "ফ্রি স্যাম্পল PDF (প্রথম কয়েক পাতা — পুরো ফাইল এখানে দিও না, এটা সবাই দেখতে পায়)", p.preview_url, "samples", "application/pdf")}
      <label class="field"><span>ভেতরে যা আছে (এক লাইনে একটা)</span><textarea name="includes" rows="4" placeholder="৪৮টা নিয়ম, প্রতিটা এক পাতায়&#10;প্রতিটা নিয়মের বাংলা উদাহরণ&#10;প্রিন্ট করার মতো চেকলিস্ট">${esc((p.includes || []).join("\n"))}</textarea></label>
      <div class="grid2">
        <label class="field"><span>ক্রম (ছোট সংখ্যা আগে)</span><input type="number" name="sort" value="${esc(p.sort ?? 100)}"></label>
        <label class="check" style="align-self:end;padding-bottom:12px"><input type="checkbox" name="published" ${p.published ? "checked" : ""}> প্রকাশ করো</label>
      </div>
      <div class="savebar">
        ${p.slug ? `<a class="btn btn-ghost" href="../product.html?p=${encodeURIComponent(p.slug)}" target="_blank">দেখুন ↗</a>` : ""}
        <button class="btn btn-maroon" type="submit">💾 সেভ করো</button>
      </div>
    </form>`;
  const f = $("#f");
  $("#back").onclick = () => go("products");
  bindForm(f);
  f.onsubmit = async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f));
    const rec = {
      kind: v.kind,
      title: v.title.trim(),
      slug: slugify(v.slug) || slugify(v.title) || "item-" + Date.now().toString(36),
      subtitle: v.subtitle.trim(),
      description: v.description.trim(),
      cover_url: v.cover_url.trim(),
      price: Math.max(0, Math.round(Number(v.price) || 0)),
      mrp: Math.max(0, Math.round(Number(v.mrp) || 0)),
      format: v.format.trim(),
      store: v.store.trim(),
      buy_url: v.buy_url.trim(),
      preview_url: v.preview_url.trim(),
      includes: v.includes.split("\n").map((x) => x.trim()).filter(Boolean),
      sort: Number(v.sort) || 100,
      published: !!v.published,
    };
    await save("products", p.id, rec, (saved) => productForm(saved));
  };
}

// ── যোগাযোগ ফর্মের মেসেজ ───────────────────────────
async function messagesList() {
  main().innerHTML = `<div class="skeleton"></div>`;
  const { data, error } = await sb.from("messages").select("*").order("created_at", { ascending: false }).limit(200);
  if (error) return fail(error, true);
  const when = (t) => new Date(t).toLocaleString("bn-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  const reply = (c) => (/@/.test(c) ? `mailto:${c}` : `https://wa.me/${c.replace(/[^\d]/g, "")}`);
  const open = data.filter((m) => !m.done).length;
  main().innerHTML = `
    <div class="top"><h1>মেসেজ</h1><span>${open ? `${num(open)}টা উত্তর বাকি` : "সব উত্তর দেওয়া হয়েছে ✓"}</span></div>
    <div class="msgs">
      ${data.map((m) => `
        <div class="panel msg${m.done ? " done" : ""}">
          <div class="msg-head">
            <b>${esc(m.name)}</b>
            <a href="${esc(reply(m.contact))}" target="_blank" rel="noopener">${esc(m.contact)}</a>
            <span class="status ${m.done ? "on" : "off"}">${esc(m.topic || "")}</span>
            <small>${when(m.created_at)}</small>
          </div>
          <p>${esc(m.body).replace(/\n/g, "<br>")}</p>
          <div class="acts">
            <button class="btn btn-ghost btn-sm" data-done="${m.id}" data-v="${m.done ? "" : "1"}">${m.done ? "↺ আবার খোলো" : "✓ উত্তর দেওয়া হয়েছে"}</button>
            <button class="btn btn-danger btn-sm" data-delmsg="${m.id}">মুছুন</button>
          </div>
        </div>`).join("") || `<p class="empty">এখনো কোনো মেসেজ আসেনি</p>`}
    </div>`;
  $$("[data-done]").forEach((b) => (b.onclick = async () => {
    const { error } = await sb.from("messages").update({ done: !!b.dataset.v }).eq("id", b.dataset.done);
    error ? fail(error) : go("messages");
  }));
  $$("[data-delmsg]").forEach((b) => (b.onclick = async () => {
    if (!confirm("মেসেজটা মুছে ফেলবে?")) return;
    const { error } = await sb.from("messages").delete().eq("id", b.dataset.delmsg);
    error ? fail(error) : go("messages");
  }));
}

// ── বাংলাদেশ থেকে টাকার খাতা: YouTube স্ক্রিনশট রিভিউ (takar-khata-bd.html) ───────────────────────────
async function bdList() {
  main().innerHTML = `<div class="skeleton"></div>`;
  const { data, error } = await sb.from("bd_claims").select("*").order("created_at", { ascending: false }).limit(200);
  if (error) return fail(error, true);
  const when = (t) => new Date(t).toLocaleString("bn-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  const paths = data.flatMap((c) => c.shots || []);
  const urls = {};
  if (paths.length) {
    const { data: signed } = await sb.storage.from("claims").createSignedUrls(paths, 3600);
    (signed || []).forEach((x) => x.signedUrl && (urls[x.path] = x.signedUrl));
  }
  const dupes = {};
  // নতুন জমায় Gmail (21 Dec), পুরোনোগুলোয় WhatsApp নম্বর
  const who = (c) => c.email || c.whatsapp || "";
  data.forEach((c) => (dupes[who(c)] = (dupes[who(c)] || 0) + 1));
  const msg = (c) => `নমস্কার ${c.yt_name}, sus.lessons থেকে বলছি। আপনার YouTube স্ক্রিনশট দেখা হয়েছে, ধন্যবাদ! এই নিন আপনার টাকার খাতা:`;
  const send = (c) => c.email
    ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(c.email)}&su=${encodeURIComponent("আপনার টাকার খাতা · sus.lessons")}&body=${encodeURIComponent(msg(c) + "\n\n")}`
    : `https://wa.me/${String(c.whatsapp).replace(/[^\d]/g, "")}?text=${encodeURIComponent(msg(c))}`;
  const LBL = ["Subscribe", "Like", "Comment"];
  const lbl = (p, i) => ({ end: "ভিডিও শেষ", sub: "Subscribe", like: "Like", comment: "Comment" })[(p.split("/").pop() || "").split(".")[0]] || LBL[i] || "";
  const STAT = { new: ["off", "রিভিউ বাকি"], sent: ["on", "পাঠানো হয়েছে"], rejected: ["fail", "বাতিল"] };
  const open = data.filter((c) => c.status === "new").length;
  main().innerHTML = `
    <div class="top"><h1>🇧🇩 BD টাকার খাতা</h1><span>${open ? `${num(open)}টা রিভিউ বাকি` : "সব রিভিউ করা হয়েছে ✓"}</span></div>
    <p class="muted" style="margin:-6px 0 16px">স্ক্রিনশট দেখে ঠিক থাকলে “Gmail-এ পাঠাও” চাপো, মেলে খাতার PDF (বা ডাউনলোডের লিংক) জুড়ে Send করো, তারপর “✓ পাঠানো হয়েছে”। পুরোনো জমায় WhatsApp-এর বোতাম থাকবে।</p>
    <div class="msgs">
      ${data.map((c) => `
        <div class="panel msg${c.status !== "new" ? " done" : ""}">
          <div class="msg-head">
            <b>${esc(c.yt_name)}</b>
            <a href="${esc(send(c))}" target="_blank" rel="noopener">${esc(who(c))}</a>
            <span class="status ${STAT[c.status][0]}">${STAT[c.status][1]}</span>
            ${dupes[who(c)] > 1 ? `<span class="status fail">${c.email ? "এই Gmail-এ" : "এই নম্বরে"} ${num(dupes[who(c)])}বার জমা</span>` : ""}
            <small>${when(c.created_at)} · ${esc(c.tz || "")}${c.watch_secs ? ` · ⏱ খোলার ${num(Math.round(c.watch_secs / 60))} মিনিট পরে জমা` : ""}</small>
          </div>
          ${c.comment ? `<p>কমেন্ট: “${esc(c.comment)}”</p>` : ""}
          <div class="bd-shots">${(c.shots || []).map((p, i) => urls[p] ? `<a href="${esc(urls[p])}" target="_blank" rel="noopener"><img src="${esc(urls[p])}" alt="" loading="lazy"><span>${lbl(p, i)}</span></a>` : `<span class="bd-miss">${lbl(p, i)}: ছবি নেই</span>`).join("")}</div>
          <div class="acts">
            <a class="btn btn-gold btn-sm" href="${esc(send(c))}" target="_blank" rel="noopener">${c.email ? "Gmail-এ পাঠাও" : "WhatsApp-এ পাঠাও"}</a>
            ${c.status !== "sent" ? `<button class="btn btn-ghost btn-sm" data-bd="${c.id}" data-st="sent">✓ পাঠানো হয়েছে</button>` : ""}
            ${c.status !== "rejected" ? `<button class="btn btn-ghost btn-sm" data-bd="${c.id}" data-st="rejected">✕ বাতিল</button>` : ""}
            ${c.status !== "new" ? `<button class="btn btn-ghost btn-sm" data-bd="${c.id}" data-st="new">↺ আবার খোলো</button>` : ""}
            <button class="btn btn-danger btn-sm" data-delbd="${c.id}">মুছুন</button>
          </div>
        </div>`).join("") || `<p class="empty">এখনো কেউ জমা দেয়নি</p>`}
    </div>`;
  $$("[data-bd]").forEach((b) => (b.onclick = async () => {
    const { error } = await sb.from("bd_claims").update({ status: b.dataset.st }).eq("id", b.dataset.bd);
    error ? fail(error) : go("bd");
  }));
  $$("[data-delbd]").forEach((b) => (b.onclick = async () => {
    if (!confirm("এই জমা আর তার স্ক্রিনশট মুছে ফেলবে?")) return;
    const c = data.find((x) => String(x.id) === b.dataset.delbd);
    if (c?.shots?.length) await sb.storage.from("claims").remove(c.shots);
    const { error } = await sb.from("bd_claims").delete().eq("id", c.id);
    error ? fail(error) : go("bd");
  }));
}

// দেশ অনুযায়ী ভিজিটর আর "কিনুন" বোতাম চাপা (টাইমজোন থেকে)
function countryPanel(rows) {
  const by = {};
  rows.forEach((r) => {
    const c = country(r.tz);
    by[c] = by[c] || { visitors: 0, buyers: 0, tz: new Set() };
    by[c].visitors += Number(r.visitors) || 0;
    by[c].buyers += Number(r.buyers) || 0;
    if (c === "other" && r.tz) by[c].tz.add(r.tz);
  });
  const order = ["in", "bd", "other", "unknown"].filter((c) => by[c] && (by[c].visitors || by[c].buyers));
  if (!order.length) return "";
  return `<div class="panel"><h2>কোন দেশ থেকে</h2>
    <ol class="rank countries">
      <li class="head"><span></span><small>ভিজিটর</small><small>কিনুন চেপেছে</small></li>
      ${order.map((c) => `<li><span>${COUNTRY_NAME[c]}${by[c].tz.size ? ` <small>${esc([...by[c].tz].slice(0, 4).join(", "))}</small>` : ""}</span><b>${num(by[c].visitors)}</b><b>${num(by[c].buyers)}</b></li>`).join("")}
    </ol>
    <p class="hint">দেশ বোঝা হয় ভিজিটরের ফোন/কম্পিউটারের টাইমজোন থেকে (IP নয়)। "অজানা" = এই হিসাব চালু হওয়ার আগের ভিজিট।</p>
  </div>`;
}

// ── বিক্রির অর্ডার (shop function + razorpay-webhook → orders) ───────────────────────────
// created = পেমেন্ট খুলেছে কিন্তু শেষ করেনি (পেন্ডিং), failed = চেষ্টা করেছে কিন্তু হয়নি, paid = কিনেছে
const ORDER_STATUS = {
  paid: ["কিনেছে", "on"],
  failed: ["ব্যর্থ", "fail"],
  created: ["পেন্ডিং", "off"],
  refunded: ["টাকা ফেরত", "off"],
};
// ইমেইলে নিজে থেকে পাঠানো (mail-send function → orders.mail_status)
const MAIL_STATUS = {
  sending: ["ইমেইল: পাঠাচ্ছে", "off"],
  sent: ["ইমেইল: পাঠানো হয়েছে", "off"],
  delivered: ["ইমেইল: পৌঁছেছে ✓", "on"],
  failed: ["ইমেইল: যায়নি", "fail"],
};
const MAIL_PRODUCTS = ["chhokka-36", "takar-khata"];
// ১০ মিনিটেও "পাঠাচ্ছে"-তে আটকে থাকলে সেটাও যায়নি ধরো
const mailFailed = (o) => o.status === "paid" && MAIL_PRODUCTS.includes(o.product) && (o.mail_status === "failed" || (o.mail_status === "sending" && Date.now() - Date.parse(o.mail_at) > 6e5));

// বাড়ির প্ল্যানের অর্ডারে কাস্টমারের আঁকা জমি ("জমির নকশা": ফুটে কোণগুলো)
function plotSvg(text) {
  const P = fromText(text);
  if (P.length < 3 || P.length > LET.length || !P.every((p) => p.length === 2 && p.every(Number.isFinite))) return "";
  const v = fit(P, 320);
  return `<svg class="plot" viewBox="0 0 400 400" role="img" aria-label="জমির নকশা">${plotParts(P, v).join("")}${P.map((p, i) => { const [x, y] = px(v, p); return `<circle class="p-dot" cx="${x}" cy="${y}" r="11"/><text class="p-t p-n" x="${x}" y="${y}">${LET[i]}</text>`; }).join("")}${NORTH}</svg>`;
}
// বাড়ির প্ল্যানের অর্ডার থেকে Claude-এর জন্য তৈরি প্রম্পট: কাস্টমার যা যা চেয়েছে আর কিনেছে, সব বানানোর নির্দেশ
const ADDON_SPEC = [
  [/কত টাকা/, "কাজ ধরে খরচের হিসেব: ভিত, কলাম-বিম, ছাদ ঢালাই, গাঁথনি, প্লাস্টার, মেঝে, দরজা-জানালা, ইলেকট্রিক, জল, রং। প্রতিটা ভাগে মাল + মজুরি, আজকের পশ্চিমবঙ্গের আন্দাজি দাম (₹), মোট, আর ±১৫% হাতে রাখার কথা। দাম আন্দাজ, সেটা স্পষ্ট লেখো।"],
  [/ইলেকট্রিক/, "ইলেকট্রিকের প্ল্যান (আলাদা পাতা, প্রতি তলা): মিটার আর DB-র জায়গা, প্রতি ঘরে আলো, পাখা, 6A/16A সকেট, AC, গিজার, ফ্রিজ, মাইক্রোওয়েভ, ইনভার্টার, TV/ইন্টারনেট পয়েন্ট, সুইচবোর্ডের উচ্চতা, সার্কিট ভাগ আর তারের মাপ (1.5/2.5/4 sq mm), আর্থিং। চিহ্নের legend দাও। ঢালাইয়ের আগে কনসিল্ড পাইপ কোথায় বসবে, সেটা দেখাও।"],
  [/জল আর পাইপ/, "জল আর পাইপের প্ল্যান (আলাদা পাতা): ছাদের ট্যাঙ্কের জায়গা আর লিটার, পাম্প, সাপ্লাই লাইন (CPVC/uPVC, মাপ), বাথরুম-রান্নাঘরের প্রতিটা ফিটিং, নিকাশির ঢাল, সেপটিক ট্যাঙ্ক আর সোক পিট (মাপসহ, কুয়ো বা পুকুর থেকে দূরত্ব), বৃষ্টির জলের পাইপ।"],
  [/রঙের/, "রঙের আইডিয়া: বাইরে আর প্রতিটা ঘরের জন্য ২-৩টে রঙের জুটি, রঙের কোড আর নাম, কোন দেওয়ালে কোনটা, দিক আর আলো বুঝে। ছোট রঙিন ছবিতে দেখাও।"],
  [/3D/, "সামনের আর চারপাশের 3D ছবি: সামনে থেকে, কোণ থেকে আর ওপর থেকে অন্তত ৩টে ছবি, প্ল্যানের মাপ মিলিয়ে। রাস্তা, গাছ, পাশের জিনিস আন্দাজে দেখাও।"],
  [/ঘর সাজানো/, "ঘর সাজানোর প্ল্যান (প্রতি তলা): খাট, আলমারি, সোফা, ডাইনিং টেবিল, রান্নাঘরের তাক আর স্ল্যাব, ঠাকুরের আসন, TV-র জায়গা, মাপসহ ওপর থেকে দেখা ছবিতে; হাঁটার পথ কমপক্ষে ৩ ফুট; ছোট ঘরে জায়গা বাঁচানোর ২-৩টে বুদ্ধি।"],
  [/মালপত্র/,"মালপত্রের হিসেব: সিমেন্ট (বস্তা), বালি, স্টোন চিপস (CFT), ইট (সংখ্যা), রড (প্রতিটা ব্যাস কত কেজি), বাঁধার তার, জল-নিরোধক, ১০% অপচয় ধরে। দোকানে মিলিয়ে কেনার মতো টেবিল।"],
];
function claudePrompt(o) {
  const d = o.details?.form || {}, ad = o.details?.addons || [];
  const P = fromText(d["জমির নকশা"]);
  const drawn = P.length > 2 && P.every((p) => p.length === 2 && p.every(Number.isFinite));
  const plot = drawn
    ? [`কোণগুলো (ফুটে; x বাড়ে পুবে, y বাড়ে দক্ষিণে, ওপর = উত্তর): ${P.map((p, i) => `${LET[i]} (${p[0]}, ${p[1]})`).join(", ")}`,
       `পাশগুলো: ${sides(P).map((len, i) => `${LET[i]}-${LET[(i + 1) % P.length]} ${len.toFixed(1)} ফুট, ${sideDir(P, i)} দিকে`).join("; ")}`,
       `মোট জমি প্রায় ${Math.round(area(P))} বর্গফুট (${(area(P) / 720).toFixed(2)} কাঠা)`].join("\n")
    : `কাস্টমার মাপ পরে দেবে বলেছে ("${d["জমির মাপ"] || "মাপ নেই"}")। WhatsApp-এ পাঠানো মাপ বা খাতার ছবি আমি এই মেসেজের সঙ্গে দেব। মাপ না পেলে কিছু আঁকবে না, আগে আমাকে জিজ্ঞেস করবে।`;
  const skip = new Set(["নাম", "WhatsApp", "জায়গা", "জমির নকশা", "জমি", "জমির পাশ", "জমির মাপ"]);
  const answers = Object.entries(d).filter(([k]) => !skip.has(k)).map(([k, v]) => `- ${k}: ${v}`).join("\n");
  const spec = (name) => (ADDON_SPEC.find(([re]) => re.test(name)) || [null, `${name}: কাস্টমারের চাওয়া অনুযায়ী পুরোটা করে দাও।`])[1];
  const extra = ad.map((a, i) => `${5 + i}. ${spec(a.name)}`).join("\n");
  const floors = Number(d["এখন কত তলা"]) || 1, base = Math.max(floors, Number(d["ভিত কত তলার"]) || floors);
  const more = d["আর চাই"] && d["আর চাই"] !== "কিছু না" ? `, সঙ্গে ${d["আর চাই"]}` : "";
  return `তুমি পশ্চিমবঙ্গের অভিজ্ঞ সিভিল ইঞ্জিনিয়ার আর আর্কিটেক্ট। sus.lessons-এর "বাড়ির প্ল্যান" সার্ভিসে একজন কাস্টমার টাকা দিয়ে অর্ডার করেছে। নিচের তথ্য দিয়ে তার জন্য পুরো প্ল্যান সেট বানাও, যেটা সে মিস্ত্রির হাতে দিতে পারে।

## অর্ডার
- অর্ডার: ${o.order_id}${o.payment_id ? ` (payment ${o.payment_id})` : ""}, দিয়েছে ₹${Number(o.amount).toLocaleString("en-IN")}
- কাস্টমার: ${d["নাম"] || "-"}, বাড়ি হবে: ${d["জায়গা"] || "-"}

## জমি
${plot}

## কাস্টমারের উত্তর
${answers}

## যা যা বানাতে হবে
1. মাপ দেওয়া ঘরের প্ল্যান, প্রতি তলা আলাদা পাতা: ${d["শোবার ঘর"] || "?"}টা শোবার ঘর, ${d["বাথরুম"] || "?"}টা বাথরুম, ${d["রান্নাঘর"] || "?"}টা রান্নাঘর${more}। প্রতিটা ঘরের মাপ (ফুট-ইঞ্চি), দেওয়ালের পুরুত্ব, দরজা-জানালার জায়গা আর মাপ, সিঁড়ি। বাড়ির মুখ: ${d["বাড়ির মুখ"] || "তুমি ঠিক করো"}, রাস্তা: ${d["রাস্তা"] || "?"}।
2. ভিত আর কলামের ড্রয়িং: এখন ${floors} তলা, কিন্তু ভিত আর কলাম ${base} তলার ভার ধরে। মাটি পরীক্ষা: ${d["মাটি পরীক্ষা"] || "জানা নেই"}; চারপাশ: ${d["চারপাশ"] || "কিছু নেই"} (পুকুর বা ভরাট মাটি থাকলে সেই অনুযায়ী ভিত)। কলামের গ্রিড আর মাপ, ফুটিংয়ের মাপ আর গভীরতা, প্লিন্থ বিম।
3. বিম, ছাদ আর রডের তালিকা: প্রতিটা ফুটিং, কলাম, বিম আর স্ল্যাবে রডের ব্যাস, সংখ্যা, দূরত্ব, স্টিরাপ; শেষে বার বেন্ডিং শিডিউল টেবিল (ব্যাস অনুযায়ী মোট কেজি)। M20 কংক্রিট, Fe500 রড, IS 456 আর ভূমিকম্পের জন্য IS 13920 মেনে।
4. বাস্তু: কাস্টমার বলেছে "${d["বাস্তু"] || "-"}"। পশ্চিমবঙ্গে যা মানা হয় (মুখ, অগ্নিকোণে রান্নাঘর, ঈশান কোণে ঠাকুরঘর ইত্যাদি) সেই মতো সাজাও; "না" বললে বাদ।
${extra ? `\n### কাস্টমার এগুলোও কিনেছে\n${extra}\n` : ""}
## কীভাবে বানাবে
- আগে জমির মাপ মিলিয়ে দেখো, আর পৌরসভা বা পঞ্চায়েতের সাধারণ নিয়মে চারপাশে কতটা জায়গা ছাড়তে হবে ধরে নাও। কোনো তথ্য না মিললে বা কম থাকলে আগে আমাকে প্রশ্ন করো, আন্দাজে এগিয়ো না।
- প্রতিটা ড্রয়িং আলাদা SVG ফাইল: ফুট-ইঞ্চিতে মাপ, উত্তর দিকের তীর, স্কেল, আর নিচে টাইটেল ব্লক (sus.lessons · বাড়ির প্ল্যান · ${o.order_id} · ${d["নাম"] || ""} · পাতা নম্বর · তারিখ)। লেখা বাংলায়, সহজ ভাষায়, যাতে মিস্ত্রি বোঝে।
- তারপর সব পাতা জুড়ে একটা A3 PDF। প্রথম পাতায় সূচি আর যা যা ধরে নিয়েছ (মাটির ভার, কংক্রিটের গ্রেড ইত্যাদি)।
- শেষ পাতায় লেখো: এটা মাটি পরীক্ষা, সাইটে গিয়ে দেখা বা পঞ্চায়েত/পৌরসভার অনুমোদনের বদলি নয়; ঢালাইয়ের আগে স্থানীয় ইঞ্জিনিয়ারকে দেখিয়ে নিন।
- শেষে কাস্টমারকে WhatsApp-এ পাঠানোর জন্য ছোট একটা বাংলা মেসেজ লিখে দাও: কী কী পাঠানো হল, আর দু'বার পর্যন্ত বিনা পয়সায় বদলানো যাবে।`;
}

async function ordersList(filter = sessionStorage.getItem("orders-filter") || "all") {
  main().innerHTML = `<div class="skeleton"></div>`;
  const { data, error } = await sb.from("orders").select("*").order("created_at", { ascending: false }).limit(500);
  if (error) return fail(error, true);
  const when = (t) => new Date(t).toLocaleString("bn-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  const count = (st) => data.filter((o) => o.status === st).length;
  const paid = data.filter((o) => o.status === "paid" && !String(o.method || "").startsWith("cpa"));
  const unlocked = data.filter((o) => o.status === "paid" && String(o.method || "").startsWith("cpa")).length;
  const total = paid.reduce((n, o) => n + o.amount, 0);
  const shown = filter === "all" ? data : filter === "mailfail" ? data.filter(mailFailed) : data.filter((o) => o.status === filter);
  // কোন দেশ থেকে কতজন কেনার চেষ্টা করেছে (সব অর্ডার) আর কতজন কিনেছে
  const tries = {};
  data.forEach((o) => {
    const c = country(o.tz, o.contact);
    tries[c] = tries[c] || [0, 0];
    tries[c][0]++;
    if (o.status === "paid") tries[c][1]++;
  });
  const wa = (c) => `https://wa.me/${String(c).replace(/\D/g, "").replace(/^(\d{10})$/, "91$1")}`;
  const tabs = [["all", "সব", data.length], ["paid", "কিনেছে", count("paid")], ["failed", "ব্যর্থ", count("failed")], ["created", "পেন্ডিং", count("created")], ["refunded", "টাকা ফেরত", count("refunded")], ["mailfail", "ইমেইল যায়নি", data.filter(mailFailed).length]];
  main().innerHTML = `
    <div class="top">
      <h1>অর্ডার</h1>
      <span>${num(paid.length)}টা বিক্রি · মোট ${price(total)}${unlocked ? ` · ${num(unlocked)}টা অফারে আনলক` : ""}</span>
      <div class="acts"><button class="btn btn-ghost btn-sm" id="reload">↻ রিফ্রেশ</button></div>
    </div>
    <div class="filters">
      ${tabs.map(([k, l, n]) => `<button class="btn btn-sm ${k === filter ? "" : "btn-ghost"}" data-of="${k}">${l} (${num(n)})</button>`).join("")}
    </div>
    <div class="panel"><h2>কোন দেশ থেকে কেনার চেষ্টা</h2>
      <ol class="rank countries">
        <li class="head"><span></span><small>চেষ্টা</small><small>কিনেছে</small></li>
        ${["in", "bd", "other", "unknown"].filter((c) => tries[c]).map((c) => `<li><span>${COUNTRY_NAME[c]}</span><b>${num(tries[c][0])}</b><b>${num(tries[c][1])}</b></li>`).join("") || `<li><span>এখনো কিছু নেই</span></li>`}
      </ol>
    </div>
    <p class="hint">পেন্ডিং = পেমেন্টের পপআপ খুলেছে কিন্তু টাকা দেয়নি বা মাঝপথে বন্ধ করেছে — এদের ফোন/ইমেইল Razorpay পায় না। ব্যর্থ পেমেন্টে কে চেষ্টা করেছিল আর কেন হলো না, দুটোই দেখা যায়।</p>
    <div class="msgs">
      ${shown.map((o) => {
        const cpa = String(o.method || "").startsWith("cpa");
        const [label, cls] = cpa && o.status === "paid" ? ["অফারে আনলক", "on"] : ORDER_STATUS[o.status] || [o.status, "off"];
        return `
        <div class="panel msg${o.status === "paid" ? "" : " done"}">
          <div class="msg-head">
            <b>${price(o.amount)}</b>
            <span class="status ${cls}">${esc(label)}</span>
            <span>${COUNTRY_NAME[country(o.tz, o.contact)]}</span>
            <span>${esc(o.product)}</span>
            ${o.method ? `<span>${esc(o.method)}</span>` : ""}
            ${o.email ? `<a href="mailto:${esc(o.email)}">${esc(o.email)}</a>` : ""}
            ${o.contact ? `<a href="${esc(wa(o.contact))}" target="_blank" rel="noopener">${esc(o.contact)}</a>` : ""}
            ${o.status === "paid" && o.mail_status ? `<span class="status ${mailFailed(o) ? "fail" : MAIL_STATUS[o.mail_status]?.[1] || "off"}">${esc(mailFailed(o) ? MAIL_STATUS.failed[0] : MAIL_STATUS[o.mail_status]?.[0] || o.mail_status)}</span>` : ""}
            <small>${when(o.paid_at || o.failed_at || o.created_at)}</small>
          </div>
          ${o.status === "paid" && o.mail_error ? `<p class="err">ইমেইল: ${esc(o.mail_error)}</p>` : ""}
          ${o.status === "paid" && MAIL_PRODUCTS.includes(o.product) && !String(o.method || "").startsWith("cpa") ? `<p><button class="btn btn-sm ${mailFailed(o) ? "" : "btn-ghost"}" data-mail="${o.id}">${o.mail_status ? "ইমেইল আবার পাঠাও" : "ইমেইলে পাঠাও"}</button></p>` : ""}
          ${o.error ? (o.status === "failed" ? `<p class="err">কারণ: ${esc(o.error)}</p>` : `<p>${esc(o.error)}</p>`) : ""}
          ${o.details?.form ? `<details${o.status === "paid" ? " open" : ""}><summary><b>🏠 ${esc(o.details.form["নাম"])}</b> · <a href="${esc(wa(o.details.form.WhatsApp))}" target="_blank" rel="noopener">WhatsApp ${esc(o.details.form.WhatsApp)}</a></summary>
            ${plotSvg(o.details.form["জমির নকশা"])}
            <p>${Object.entries(o.details.form).filter(([k]) => !["নাম", "WhatsApp", "জমির নকশা"].includes(k)).map(([k, v]) => `<b>${esc(k)}:</b> ${esc(v)}`).join("<br>")}<br><b>অ্যাডঅন:</b> ${(o.details.addons || []).map((a) => `${esc(a.name)} (${price(a.price)})`).join(", ") || "নেয়নি"}</p>${o.status === "paid" ? `<p class="acts"><button class="btn btn-gold btn-sm" type="button" data-prompt="${o.id}">🤖 Claude-এর প্রম্পট কপি করো</button> <a href="/barir-plan-thanks?t=${esc(o.token)}" target="_blank" rel="noopener">🧾 ইনভয়েস দেখো</a></p>` : ""}</details>` : ""}
          <p><small>${esc(o.payment_id || o.order_id)}${o.status === "paid" && !o.details?.form ? ` · ডাউনলোড ${num(o.downloads)} বার` : ""}</small></p>
        </div>`;
      }).join("") || `<p class="empty">${filter === "all" ? "এখনো কোনো অর্ডার নেই" : "এই তালিকায় কিছু নেই"}</p>`}
    </div>`;
  $$("[data-prompt]").forEach((b) => (b.onclick = async () => {
    const o = data.find((x) => String(x.id) === b.dataset.prompt), t = claudePrompt(o);
    try { await navigator.clipboard.writeText(t); b.textContent = "✓ কপি হয়েছে, Claude-এ পেস্ট করো"; }
    catch { const a = Object.assign(document.createElement("textarea"), { value: t, rows: 12 }); a.style.width = "100%"; b.after(a); a.select(); b.textContent = "নিচের লেখাটা কপি করো"; }
  }));
  $$("[data-mail]").forEach((b) => (b.onclick = async () => {
    const o = data.find((x) => String(x.id) === b.dataset.mail);
    const to = prompt("কোন ইমেইলে পাঠাব?", o.mail_to || o.email || "");
    if (!to) return;
    b.disabled = true; b.textContent = "পাঠাচ্ছি…";
    const { error } = await sb.functions.invoke("mail-send", { body: { action: "resend", order_id: o.order_id, to } });
    const why = error ? (await error.context?.json?.().catch(() => null))?.error || error.message : "";
    toast(error ? `গেল না: ${why}` : "ইমেইলে পাঠানো হয়েছে");
    ordersList(filter);
  }));
  $$("[data-of]").forEach((b) => (b.onclick = () => {
    sessionStorage.setItem("orders-filter", b.dataset.of);
    ordersList(b.dataset.of);
  }));
  $("#reload").onclick = () => ordersList(filter);
}

// ── চা খাওয়ানো (Razorpay webhook → donations) ───────────────────────────
async function donationsList() {
  main().innerHTML = `<div class="skeleton"></div>`;
  const { data, error } = await sb.from("donations").select("*").order("created_at", { ascending: false }).limit(300);
  if (error) return fail(error, true);
  const when = (t) => new Date(t).toLocaleString("bn-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  const ok = data.filter((d) => d.status === "captured");
  const total = ok.reduce((n, d) => n + d.amount, 0);
  main().innerHTML = `
    <div class="top"><h1>চা</h1><span>${num(ok.length)} বার · মোট ${price(total)}</span></div>
    <div class="msgs">
      ${data.map((d) => `
        <div class="panel msg${d.status === "captured" ? "" : " done"}">
          <div class="msg-head">
            <b>${price(d.amount)}</b>
            <span class="status ${d.status === "captured" ? "on" : "off"}">${d.status === "captured" ? "পেয়েছি" : "ব্যর্থ"}</span>
            <span>${esc(d.method)}</span>
            ${d.email ? `<a href="mailto:${esc(d.email)}">${esc(d.email)}</a>` : ""}
            ${d.contact ? `<span>${esc(d.contact)}</span>` : ""}
            <small>${when(d.created_at)}</small>
          </div>
          ${d.items ? `<p>${esc(d.items)}</p>` : ""}
          <p><small>${esc(d.payment_id)}</small></p>
        </div>`).join("") || `<p class="empty">এখনো কেউ চা খাওয়াননি</p>`}
    </div>`;
}

// ── সেটিংস ───────────────────────────
// ── দাম: থালার হিসেব আর টাকার খাতার পুরো দাম আর "প্রথম N জন কম দামে" অফার ───────────────────────────
// settings টেবিলের "price:<slug>" সারিতে থাকে; supabase/functions/shop সেখান থেকেই দাম নেয়
// (সারি না থাকলে ফাংশনের কোডে লেখা দাম চলে — নিচের now সেটার সঙ্গে মেলানো)। first = প্রথমবার ফর্মে যা বসানো থাকে।
const PRICE_PRODUCTS = {
  "thalar-hisab": { name: "থালার হিসেব", now: { full: 349, early: 179, slots: 1, since: "2026-12-08T16:14:00Z" } },
  "takar-khata": { name: "টাকার খাতা", now: { full: 179, early: 0, slots: 0 }, first: { full: 349, early: 179, slots: "" } },
};
let priceProduct = "thalar-hisab";
async function priceForm() {
  const slug = priceProduct, prod = PRICE_PRODUCTS[slug];
  main().innerHTML = `<div class="skeleton"></div>`;
  const key = "price:" + slug;
  const { data, error } = await sb.from("settings").select("value").eq("key", key).maybeSingle();
  if (error) return fail(error, true);
  if (slug !== priceProduct) return;   // এর মধ্যে অন্যটায় চাপ পড়েছে
  const v = { since: new Date().toISOString(), ...prod.now, ...(data?.value || {}) };
  const form = data ? v : { ...v, ...prod.first };
  const offerOn = Number(v.early) > 0 && Number(v.slots) > 0;
  let sold = 0;
  if (offerOn) {
    const r = await sb.from("orders").select("id", { count: "exact", head: true })
      .eq("product", slug).eq("status", "paid").eq("amount", Number(v.early)).gte("paid_at", new Date(v.since).toISOString());
    if (slug !== priceProduct) return;
    sold = r.count || 0;
  }
  const left = offerOn ? Math.max(0, v.slots - sold) : 0;
  const now = offerOn && left > 0 ? v.early : v.full;
  main().innerHTML = `
    <div class="top"><h1>দাম · ${prod.name}</h1><div class="acts">${Object.entries(PRICE_PRODUCTS).map(([k, p]) => `<button class="btn btn-sm ${k === slug ? "btn-maroon" : "btn-ghost"}" data-price-of="${k}" aria-pressed="${k === slug}">${p.name}</button>`).join("")}<button class="btn btn-ghost btn-sm" id="reload">↻ রিফ্রেশ</button></div></div>
    <div class="panel">
      <h2>এখন সাইটে দাম: ${price(now)}</h2>
      <p style="margin:0">${offerOn
        ? `অফার: ${price(v.early)}-এ ${num(v.slots)} জন। গোনা শুরু ${esc(showWhen(new Date(v.since).toISOString()))} থেকে — এর মধ্যে ${num(sold)} জন কিনেছে, <b>বাকি ${num(left)} জন</b>। ${left ? `তারপর দাম ${price(v.full)}।` : "অফার শেষ, পুরো দাম চলছে।"}`
        : "কোনো অফার চালু নেই, পুরো দাম চলছে।"}</p>
      ${data ? "" : `<small style="color:var(--muted)">এখনো এখান থেকে সেভ করা হয়নি — ফাংশনের কোডের দাম চলছে।${prod.first ? " নিচে অফার সাজানো আছে: কতজন পাবে লিখে সেভ করলেই চালু হবে।" : ""}</small>`}
    </div>
    <form class="form" id="f">
      <label class="field"><span>পুরো দাম (₹)</span><input type="number" name="full" min="1" step="1" required value="${esc(form.full)}"></label>
      <h2 style="font-size:1.4rem;margin-top:10px">🎟️ প্রথম কয়েকজন কম দামে</h2>
      <small style="color:var(--muted)">যতজন বলবে, ততজন কেনার পর দাম নিজে থেকেই পুরো দামে চলে যাবে। পাতায় দেখায় "আর মাত্র N জন পাবেন"।</small>
      <label class="check"><input type="checkbox" name="on" ${Number(form.early) > 0 ? "checked" : ""}> অফার চালু রাখো</label>
      <div class="grid2">
        <label class="field"><span>অফারের দাম (₹)</span><input type="number" name="early" min="1" step="1" value="${esc(form.early || 179)}"></label>
        <label class="field"><span>কতজন পাবে</span><input type="number" name="slots" min="1" step="1" value="${esc(form.slots === "" ? "" : form.slots || 1)}"></label>
      </div>
      <label class="field"><span>কবে থেকে গোনা (এর পরের বিক্রিগুলো গোনা হয়)</span><input type="datetime-local" name="since" value="${esc(localInput(new Date(v.since).toISOString()))}"></label>
      <label class="check"><input type="checkbox" name="restart"> এখন থেকে নতুন করে গোনো (আগের বিক্রি ধরবে না)</label>
      <div class="savebar"><button class="btn btn-maroon" type="submit">💾 সেভ করো</button></div>
    </form>`;
  $("#reload").onclick = () => priceForm();
  $$("[data-price-of]").forEach((b) => (b.onclick = () => { priceProduct = b.dataset.priceOf; priceForm(); }));
  const f = $("#f");
  f.onsubmit = async (e) => {
    e.preventDefault();
    const x = Object.fromEntries(new FormData(f));
    const full = Math.round(Number(x.full));
    const early = Math.round(Number(x.early));
    const slots = Math.round(Number(x.slots));
    if (!(full >= 1)) return toast("পুরো দাম ঠিক করে লেখো");
    if (x.on && !(early >= 1 && slots >= 1)) return toast("অফারের দাম আর কতজন — দুটোই ১ বা তার বেশি দাও");
    if (x.on && early >= full && !confirm(`অফারের দাম (₹${early}) পুরো দামের (₹${full}) চেয়ে কম নয়। তবুও সেভ করবে?`)) return;
    const since = x.restart ? new Date() : new Date(x.since);
    if (x.on && isNaN(since)) return toast("গোনা শুরুর সময় দাও");
    const value = x.on
      ? { full, early, slots, since: since.toISOString() }
      : { full, early: 0, slots: 0, since: (isNaN(since) ? new Date() : since).toISOString() };
    const { error } = await sb.from("settings").upsert({ key, value });
    if (error) return fail(error);
    toast("দাম সেভ হয়েছে ✓ সাইটে সঙ্গে সঙ্গে চালু");
    priceForm();
  };
}

async function settingsForm() {
  const { data } = await sb.from("settings").select("value").eq("key", "site").maybeSingle();
  const v = { ...SEED.settings, ...(data?.value || {}) };
  const sp = { ...SEED.settings.support, ...(v.support || {}) };
  const bz = { ...SEED.settings.business, ...(v.business || {}) };
  main().innerHTML = `
    <div class="top"><h1>সেটিংস</h1></div>
    <form class="form" id="f">
      <label class="field"><span>ট্যাগলাইন</span><input type="text" name="tagline" value="${esc(v.tagline)}"></label>
      <label class="field"><span>হোমপেজের পরিচিতি</span><textarea name="intro">${esc(v.intro)}</textarea></label>
      <div class="grid2">
        <label class="field"><span>Instagram লিংক</span><input type="url" name="instagram" value="${esc(v.instagram)}"></label>
        <label class="field"><span>YouTube লিংক</span><input type="url" name="youtube" value="${esc(v.youtube)}"></label>
        <label class="field"><span>Facebook লিংক</span><input type="url" name="facebook" value="${esc(v.facebook)}"></label>
        <label class="field"><span>ফলোয়ার সংখ্যা (হোমপেজে)</span><input type="text" name="followers" value="${esc(v.followers)}"></label>
      </div>
      <h2 style="font-size:1.4rem;margin-top:10px">🏪 ব্যবসার তথ্য (যোগাযোগ, Privacy, Terms, Refund পাতায় দেখায়)</h2>
      <small style="color:var(--muted)">Razorpay / Instamojo-র মতো পেমেন্ট গেটওয়ে চালু করতে এগুলো সাইটে থাকা দরকার।</small>
      <div class="grid2">
        <label class="field"><span>ব্যবসার নাম (KYC-র নামের সঙ্গে মিলিয়ে)</span><input type="text" name="b_name" value="${esc(bz.name)}"></label>
        <label class="field"><span>মালিকের নাম</span><input type="text" name="b_owner" value="${esc(bz.owner)}"></label>
        <label class="field"><span>সাপোর্ট ইমেইল</span><input type="email" name="b_email" value="${esc(bz.email)}" placeholder="support@suslessons.in"></label>
        <label class="field"><span>ফোন</span><input type="text" name="b_phone" value="${esc(bz.phone)}" placeholder="+91 98xxxxxxx"></label>
        <label class="field"><span>WhatsApp নম্বর</span><input type="text" name="b_whatsapp" value="${esc(bz.whatsapp)}" placeholder="+91 98xxxxxxx"></label>
        <label class="field"><span>শহর (Terms-এ আদালতের এক্তিয়ার)</span><input type="text" name="b_city" value="${esc(bz.city)}" placeholder="Kolkata, West Bengal"></label>
        <label class="field"><span>কাজের সময়</span><input type="text" name="b_hours" value="${esc(bz.hours)}"></label>
        <label class="field"><span>রিফান্ড চাওয়ার সময়সীমা (দিন)</span><input type="number" name="b_refundDays" min="1" value="${esc(bz.refundDays)}"></label>
      </div>
      <label class="field"><span>ঠিকানা</span><textarea name="b_address" rows="3">${esc(bz.address)}</textarea></label>

      <h2 style="font-size:1.4rem;margin-top:10px">☕ চা খাওয়ান (ফ্রি বই ডাউনলোডের সময়)</h2>
      <label class="check"><input type="checkbox" name="s_enabled" ${sp.enabled ? "checked" : ""}> চালু রাখো</label>
      <div class="grid2">
        <label class="field"><span>শিরোনাম</span><input type="text" name="s_title" value="${esc(sp.title)}"></label>
        <label class="field"><span>UPI ID</span><input type="text" name="s_upi" value="${esc(sp.upi)}" placeholder="name@upi"></label>
        <label class="field"><span>UPI-তে দেখানো নাম</span><input type="text" name="s_upiName" value="${esc(sp.upiName)}"></label>
        <label class="field"><span>বিকাশ নম্বর</span><input type="text" name="s_bkash" value="${esc(sp.bkash)}"></label>
      </div>
      <label class="field"><span>লেখা</span><textarea name="s_text">${esc(sp.text)}</textarea></label>
      <label class="field"><span>অন্য পেমেন্ট লিংক (Razorpay / Buy Me a Coffee ইত্যাদি)</span><input type="url" name="s_link" value="${esc(sp.link)}"></label>
      <div class="savebar"><button class="btn btn-maroon" type="submit">💾 সেভ করো</button></div>
    </form>`;
  const f = $("#f");
  f.onsubmit = async (e) => {
    e.preventDefault();
    const x = Object.fromEntries(new FormData(f));
    const value = {
      tagline: x.tagline.trim(),
      intro: x.intro.trim(),
      instagram: x.instagram.trim(),
      youtube: x.youtube.trim(),
      facebook: x.facebook.trim(),
      followers: x.followers.trim(),
      business: {
        name: x.b_name.trim() || "sus.lessons", owner: x.b_owner.trim(), email: x.b_email.trim(), phone: x.b_phone.trim(),
        whatsapp: x.b_whatsapp.trim(), city: x.b_city.trim(), hours: x.b_hours.trim(), address: x.b_address.trim(),
        refundDays: Math.max(1, Number(x.b_refundDays) || 7),
      },
      support: { enabled: !!x.s_enabled, title: x.s_title.trim(), text: x.s_text.trim(), upi: x.s_upi.trim(), upiName: x.s_upiName.trim(), bkash: x.s_bkash.trim(), link: x.s_link.trim() },
    };
    const { error } = await sb.from("settings").upsert({ key: "site", value });
    error ? fail(error) : toast("সেভ হয়েছে ✓");
  };
}

// ── Bio লিংক: suslessons.in/bio পাতায় কী থাকবে, কোনটা আগে ───────────────────────────
// settings টেবিলের "bio" সারিতে পুরো তালিকা একসঙ্গে থাকে; তালিকার ক্রমই পাতার ক্রম
async function bioForm() {
  main().innerHTML = `<div class="skeleton" style="min-height:300px"></div>`;
  const { data, error } = await sb.from("settings").select("value").eq("key", "bio").maybeSingle();
  if (view !== "bio") return;
  // আনা না গেলে ফর্ম দেখিও না, নইলে সেভ করলে আসল তালিকা মুছে যাবে
  if (error) return void (main().innerHTML = `<div class="notice">লিংকগুলো আনা গেল না: ${esc(error.message)}<br>পাতাটা রিফ্রেশ করে আবার দেখো।</div>`);
  const links = Array.isArray(data?.value?.links) ? data.value.links : DEFAULT_BIO.links;
  main().innerHTML = `
    <div class="top"><h1>Bio লিংক</h1><a class="btn btn-ghost btn-sm" href="../bio.html" target="_blank">পাতাটা দেখুন ↗</a></div>
    <p class="hint">Instagram / Facebook bio-তে দাও: <b>suslessons.in/bio</b>। উপরে যেটা, পাতায় সেটাই আগে। বড় কার্ডগুলো সবসময় “অন্যান্য”-র উপরে থাকে।</p>
    <form class="form" id="f">
      <div class="repeat" id="bio">${links.map((l) => bioItem(l)).join("")}</div>
      <button type="button" class="btn btn-ghost btn-sm add" id="addBio">+ নতুন লিংক</button>
      <div class="savebar"><span class="hint" id="dirty" hidden>বদলগুলো এখনো সেভ হয়নি</span><button class="btn btn-maroon" type="submit">💾 সেভ করো</button></div>
    </form>`;
  const f = $("#f"), box = $("#bio");
  const dirty = (on = true) => ($("#dirty").hidden = !on);
  const paint = () => {
    const all = $$(".bio-item", box);
    all.forEach((el, i) => {
      $(".no", el).textContent = num(i + 1);
      $("[data-move=top]", el).disabled = $("[data-move=up]", el).disabled = i === 0;
      $("[data-move=down]", el).disabled = i === all.length - 1;
      $(".name", el).textContent = $("[name=title]", el).value.trim() || "নতুন লিংক";
      el.classList.toggle("off", !$("[name=on]", el).checked);
    });
  };
  bindForm(f);
  paint();
  f.addEventListener("input", () => { paint(); dirty(); });
  f.addEventListener("change", () => { paint(); dirty(); });
  $("#addBio").onclick = () => {
    box.insertAdjacentHTML("beforeend", bioItem({ on: true, big: true, color: "holud" }, true));
    paint(); dirty();
    $("[name=title]", box.lastElementChild).focus();
  };
  box.addEventListener("click", (e) => {
    const el = e.target.closest(".bio-item");
    if (e.target.closest("[data-drop]")) {
      if (!confirm(`“${$(".name", el).textContent}” তালিকা থেকে বাদ দেবে?`)) return;
      el.remove(); paint(); dirty();
      return;
    }
    const b = e.target.closest("[data-move]");
    if (!b) return;
    if (b.dataset.move === "top") box.prepend(el);
    else if (b.dataset.move === "up") el.previousElementSibling?.before(el);
    else el.nextElementSibling?.after(el);
    paint(); dirty();
    if (!b.disabled) b.focus();
  });
  f.onsubmit = async (e) => {
    e.preventDefault();
    const out = [];
    for (const el of $$(".bio-item", box)) {
      const v = (n) => $(`[name=${n}]`, el).value.trim();
      const on = (n) => $(`[name=${n}]`, el).checked;
      const url = cleanUrl(v("url"));
      if (!v("title") || !url) {
        $("details", el).open = true;
        $(v("title") ? "[name=url]" : "[name=title]", el).focus();
        return toast(v("title") ? "লিংকটা ঠিক নেই, দেখে নাও" : "নামটা লেখো");
      }
      out.push({ title: v("title"), sub: v("sub"), url, img: v("img"), color: v("color"), big: v("big") === "1", on: on("on"), india: on("india") });
    }
    const btn = $("[type=submit]", f);
    btn.disabled = true;
    const { error } = await sb.from("settings").upsert({ key: "bio", value: { links: out } });
    btn.disabled = false;
    if (error) return fail(error);
    dirty(false);
    toast("সেভ হয়েছে ✓");
  };
}

const bioItem = (l = {}, open = false) => `
  <div class="bio-item">
    <div class="bio-head">
      <b class="no"></b><span class="name"></span>
      <label class="check"><input type="checkbox" name="on" ${l.on ? "checked" : ""}> দেখাও</label>
      <span class="acts">
        <button type="button" class="btn btn-ghost btn-sm" data-move="top">প্রথমে আনো</button>
        <button type="button" class="btn btn-ghost btn-sm" data-move="up" aria-label="উপরে তোলো">↑</button>
        <button type="button" class="btn btn-ghost btn-sm" data-move="down" aria-label="নিচে নামাও">↓</button>
      </span>
    </div>
    <details ${open ? "open" : ""}>
      <summary>লেখা, লিংক, ছবি বদলাও</summary>
      <div class="bio-fields">
        <div class="grid2">
          <label class="field"><span>নাম</span><input type="text" name="title" value="${esc(l.title || "")}" placeholder="টাকার খাতা চাই"></label>
          <label class="field"><span>লিংক</span><input type="text" name="url" value="${esc(l.url || "")}" placeholder="/takar-khata বা https://…"></label>
        </div>
        <label class="field"><span>নিচের ছোট লেখা (না দিলেও চলে)</span><input type="text" name="sub" value="${esc(l.sub || "")}"></label>
        <div class="grid2">
          <label class="field"><span>কীভাবে দেখাবে</span><select name="big"><option value="1" ${l.big ? "selected" : ""}>বড় কার্ড</option><option value="0" ${l.big ? "" : "selected"}>ছোট লিংক, “অন্যান্য”-তে</option></select></label>
          <label class="field"><span>কার্ডের রং</span><select name="color">${Object.entries(COLORS).map(([k, n]) => `<option value="${k}" ${k === l.color ? "selected" : ""}>${n}</option>`).join("")}</select></label>
        </div>
        ${uploadField("img", "ছবি (চৌকো ছবি সবচেয়ে ভালো; শুধু বড় কার্ডে দেখায়)", l.img, "bio")}
        <label class="check"><input type="checkbox" name="india" ${l.india ? "checked" : ""}> শুধু ভারতের লোককে দেখাও</label>
        <button type="button" class="btn btn-danger btn-sm add" data-drop>তালিকা থেকে বাদ দাও</button>
      </div>
    </details>
  </div>`;

// ── শেয়ার করা টুকরো ───────────────────────────
function uploadField(name, label, value = "", folder, accept = "image/*") {
  const isImg = accept.startsWith("image");
  return `
    <div class="field">
      <span>${label}</span>
      <div class="upload">
        <input type="text" name="${name}" value="${esc(value || "")}" placeholder="লিংক দাও অথবা আপলোড করো" class="input">
        <label class="btn btn-ghost btn-sm">⬆ আপলোড<input type="file" accept="${accept}" data-up="${folder}"></label>
      </div>
      ${isImg ? `<img class="thumb" src="${esc(src(value || ""))}" alt="" ${value ? "" : "hidden"}>` : ""}
    </div>`;
}

function bindForm(f) {
  f.addEventListener("click", (e) => {
    const x = e.target.closest("[data-remove]");
    if (x) x.closest(".rep-item").remove();
  });
  f.addEventListener("change", async (e) => {
    const inp = e.target.closest("input[type=file][data-up]");
    if (!inp || !inp.files[0]) return;
    const file = inp.files[0];
    const box = inp.closest(".upload");
    const target = $("input[type=text]", box);
    const label = inp.parentElement;
    label.firstChild.textContent = "⏳ আপলোড হচ্ছে…";
    const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
    const path = `${inp.dataset.up}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
    const { error } = await sb.storage.from(CONFIG.mediaBucket).upload(path, file, { contentType: file.type, upsert: false });
    label.firstChild.textContent = "⬆ আপলোড";
    inp.value = "";
    if (error) return fail(error);
    const url = sb.storage.from(CONFIG.mediaBucket).getPublicUrl(path).data.publicUrl;
    target.value = url;
    const img = box.parentElement.querySelector("img") || box.closest(".rep-item")?.querySelector("img");
    if (img) { img.src = url; img.hidden = false; img.style.visibility = ""; }
    toast("আপলোড হয়েছে ✓");
  });
}

async function save(table, id, rec, after) {
  const r = id ? sb.from(table).update(rec).eq("id", id) : sb.from(table).insert(rec);
  const { data, error } = await r.select().single();
  if (error) return fail(error);
  toast("সেভ হয়েছে ✓");
  after(data);
}

function fail(error, page = false) {
  console.error(error);
  const m = error.message || String(error);
  // নতুন টেবিল এখনো তৈরি হয়নি
  if (page && /does not exist|schema cache/.test(m))
    return (main().innerHTML = `<div class="notice">এই অংশের টেবিল এখনো তৈরি হয়নি।<br>Supabase SQL Editor-এ আবার <code>supabase/schema.sql</code> পুরোটা Run করো।</div>`);
  toast(/duplicate key/.test(m) ? "এই slug আগে থেকেই আছে — অন্য slug দাও" : "সমস্যা: " + m);
}

// published_at: পুরোনো গল্পে শুধু তারিখ ("2026-11-05"), নতুনগুলোয় তারিখ+সময়
function pubDate(v) {
  return new Date(/T/.test(v) ? v : `${v}T00:00:00+05:30`);
}
function showWhen(v) {
  if (!v) return "";
  if (!/T/.test(v)) return v;
  const d = pubDate(v);
  return `${d.toLocaleDateString("en-CA")} ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
}
// <input type="datetime-local"> চায় স্থানীয় সময় "YYYY-MM-DDTHH:MM"
function localInput(v) {
  const d = pubDate(v);
  if (isNaN(d)) return "";
  return `${d.toLocaleDateString("en-CA")}T${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
}

// JSON ফাইল (গল্পের তালিকা) থেকে ড্রাফট আনো — সব অপ্রকাশিত; একই slug থাকলে সেটা বাদ যায়, ওভাররাইট হয় না
async function importDrafts(e) {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  const list = parseList(await file.text());
  if (list) importList(list, { ask: true });
}

function parseList(text) {
  try {
    let list = JSON.parse(text);
    if (!Array.isArray(list)) list = list.stories;
    if (!Array.isArray(list) || !list.length) throw new Error("কোনো গল্প নেই");
    return list;
  } catch (err) {
    toast("JSON পড়া গেল না: " + err.message);
    return null;
  }
}

async function importList(list, { ask }) {
  const keep = ["slug", "title", "excerpt", "last_line", "cover_url", "book_slug", "law", "tags", "body", "published_at"];
  // ফাইলে published: true আর ভবিষ্যতের published_at থাকলে গল্পটা "নির্ধারিত" — সেই তারিখে নিজে থেকেই সাইটে আসবে
  const rows = list
    .filter((s) => s && s.slug && s.title && s.body)
    .map((s) => ({ ...Object.fromEntries(keep.filter((k) => k in s).map((k) => [k, s[k]])), type: "blog", published: s.published === true, slides: [] }));
  const { data: have } = await sb.from("stories").select("slug").in("slug", rows.map((r) => r.slug));
  const taken = new Set((have || []).map((r) => r.slug));
  const fresh = rows.filter((r) => !taken.has(r.slug));
  if (!fresh.length) return toast("সব গল্প আগে থেকেই আছে — কিছু যোগ হয়নি");
  const sched = fresh.filter((r) => r.published);
  const dates = sched.map((r) => showWhen(r.published_at)).filter(Boolean).sort();
  const what = sched.length
    ? `${sched.length}টা গল্প নির্ধারিত তারিখে প্রকাশ হবে (${dates[0]} থেকে ${dates[dates.length - 1]})${fresh.length > sched.length ? `, ${fresh.length - sched.length}টা খসড়া` : ""}`
    : `${fresh.length}টা গল্প অপ্রকাশিত খসড়া হিসেবে`;
  if (ask && !confirm(`${what} — যোগ করব?${taken.size ? `\n(${taken.size}টা আগে থেকেই আছে, বাদ যাবে)` : ""}`)) return;
  const { error } = await sb.from("stories").insert(fresh);
  if (error) return fail(error);
  toast(sched.length ? `${what} — ${fresh.length}টা যোগ হয়েছে ✓ — তারিখ অনুযায়ী নিজে থেকেই সাইটে আসবে` : `${fresh.length}টা ড্রাফট যোগ হয়েছে ✓ — পড়ে দেখে প্রকাশ করো`);
  go("stories");
}

// নমুনা লেখা DB-তে তোলো (প্রথমবারের জন্য)
async function importSeed() {
  if (!confirm("নমুনা ৫টা বই আর ৪টা গল্প ডাটাবেসে যোগ করব?")) return;
  const strip = ({ id, ...rest }) => rest;
  let { error } = await sb.from("books").upsert(SEED.books.map(strip), { onConflict: "slug" });
  if (!error) ({ error } = await sb.from("stories").upsert(SEED.stories.map(strip), { onConflict: "slug" }));
  if (!error) ({ error } = await sb.from("settings").upsert({ key: "site", value: SEED.settings }));
  if (error) return fail(error);
  toast("নমুনা লেখা যোগ হয়েছে ✓");
  go("stories");
}
