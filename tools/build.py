"""Supabase থেকে গল্প আর বই নিয়ে আসল HTML পাতা বানায় + sitemap.xml।

    python tools/build.py

কেন: সাইটের পাতাগুলো JS দিয়ে Supabase থেকে লেখা আনে, তাই Google/AdSense-এর crawler
প্রায় ফাঁকা পাতা দেখে ("low-value content")। এই স্ক্রিপ্ট প্রতিটা গল্প আর বইয়ের পুরো লেখা
সোজা HTML-এ লিখে দেয়:

    story/<slug>.html   → https://suslessons.in/story/<slug>
    book/<slug>.html    → https://suslessons.in/book/<slug>
    index.html, stories.html, books.html — <!--build:x--> … <!--/build:x--> এর ভেতরটা ভরে দেয়
    sitemap.xml

ছোট গল্প (MIN_CHARS-এর কম) আর যে বইয়ের কোনো গল্প নেই — সেগুলো noindex, sitemap-এ নেই, ad নেই।
নতুন গল্প প্রকাশের পর চালিয়ে push করো। GitHub Action রোজ রাত ১২:১০-এ নিজেই চালায়।
"""
import json
import re
import shutil
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from html import escape as _esc
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://suslessons.in"
MIN_CHARS = 1500  # এর চেয়ে ছোট গল্প Google-এর চোখে "thin" — noindex
ADS = '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5493495653333618" crossorigin="anonymous"></script>'

cfg = (ROOT / "assets/js/config.js").read_text(encoding="utf-8")
URL = re.search(r'supabaseUrl:\s*"([^"]+)"', cfg).group(1)
KEY = re.search(r'supabaseAnonKey:\s*"([^"]+)"', cfg).group(1)
# bump.py যে ভার্সন বসিয়েছে, নতুন পাতাতেও সেটাই
VER = re.search(r"site\.css\?v=(\w+)", (ROOT / "index.html").read_text(encoding="utf-8")).group(1)
IST = timezone(timedelta(hours=5, minutes=30))
NOW = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")  # এর পরের সময়ের গল্প এখনো "নির্ধারিত"
TODAY = datetime.now(IST).date().isoformat()


def ist_day(v):
    """published_at (শুধু তারিখ, বা তারিখ+সময়) → ভারতের সময়ে YYYY-MM-DD"""
    v = str(v or "")
    if "T" not in v:
        return v[:10]
    return datetime.fromisoformat(v.replace("Z", "+00:00")).astimezone(IST).date().isoformat()


def rows(table, query):
    req = urllib.request.Request(
        f"{URL}/rest/v1/{table}?{query}",
        headers={"apikey": KEY, "Authorization": f"Bearer {KEY}"},
    )
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


# ── ui.js-এর ফরম্যাটিং, Python-এ ───────────────────────────
def esc(s=""):
    return _esc(str(s or ""), quote=True).replace("&#x27;", "&#39;")


def plain(s=""):
    return re.sub(r"==|\*\*", "", str(s or ""))


def inline(s=""):
    out = esc(s)
    out = re.sub(r"==(.+?)==", r"<mark>\1</mark>", out)
    return re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", out)


def safe_url(u=""):
    u = str(u or "").strip()
    if not u:
        return ""
    if re.match(r"^(https?:|mailto:|upi:)", u, re.I):
        return esc(u)
    if re.match(r"^[\w./-]+$", u) and not u.startswith("//"):
        return esc(u if u.startswith("/") else "/" + u)
    return ""


VIDEO_SHOT = re.compile(r"assets/img/(scene|thumb)-\d+\.jpg", re.I)


def render_body(src=""):
    out = []
    for b in re.split(r"\n\s*\n", str(src or "").replace("\r", "")):
        b = b.strip()
        if not b:
            continue
        img = re.match(r"^!\[(.*?)\]\((.+?)\)$", b)
        if img and VIDEO_SHOT.search(b):
            continue
        if b == "---":
            out.append('<hr class="rule">')
        elif b.startswith("## "):
            out.append(f"<h2>{inline(b[3:])}</h2>")
        elif b.startswith("> "):
            out.append(f'<blockquote class="statement">{inline(b[2:])}</blockquote>')
        elif b.startswith("• "):
            out.append(f'<p><span class="tag tag-now">{inline(b[2:])}</span></p>')
        elif b.startswith("~ "):
            out.append(f'<p><span class="tag tag-past">{inline(b[2:])}</span></p>')
        elif all(re.match(r"^[-*] ", l.strip()) for l in b.split("\n")):
            out.append("<ul>" + "".join(f"<li>{inline(l.strip()[2:])}</li>" for l in b.split("\n")) + "</ul>")
        elif img:
            cap = f"<figcaption>{esc(img[1])}</figcaption>" if img[1] else ""
            out.append(f'<figure><img src="{safe_url(img[2])}" alt="{esc(img[1])}" loading="lazy">{cap}</figure>')
        elif say := re.match(r"^@(.+?):\s*([\s\S]+)$", b):
            out.append(f'<div class="caption-box"><span class="speaker">{esc(say[1])}</span><p>{inline(say[2])}</p></div>')
        else:
            out.append(f"<p>{inline(b).replace(chr(10), '<br>')}</p>")
    return "\n".join(out)


def text_len(body=""):
    return len(re.sub(r"[=*#>•~@\-\s]", "", str(body or "")))


BN = str.maketrans("0123456789", "০১২৩৪৫৬৭৮৯")
MONTHS = "জানুয়ারি ফেব্রুয়ারি মার্চ এপ্রিল মে জুন জুলাই আগস্ট সেপ্টেম্বর অক্টোবর নভেম্বর ডিসেম্বর".split()


def fmt_date(d):
    if not d:
        return ""
    y, m, day = ist_day(d).split("-")
    return f"{int(day)} {MONTHS[int(m) - 1]} {y}".translate(BN)


def bn(n):
    return str(n).translate(BN)


# ── ব্র্যান্ড আর কার্ড ───────────────────────────
WORDMARK = '<span class="wordmark">— sus.lessons —</span>'


def avatar(size=44):
    return f'<span class="avatar" style="--s:{size}px"><img src="/assets/brand/avatar.jpg" alt="sus.lessons" width="{size}" height="{size}"></span>'


def law_tag(law):
    return f'<span class="law">LAW {esc(str(law).zfill(2))}</span>' if law else ""


def story_card(s):
    href = f"/story/{esc(s['slug'])}"
    media = f'<img src="{safe_url(s["cover_url"])}" alt="" loading="lazy">' if s.get("cover_url") and not VIDEO_SHOT.search(s["cover_url"]) else f'<div class="sc-blank">{WORDMARK}</div>'
    chips = "".join(f'<span class="chip">{esc(t)}</span>' for t in (s.get("tags") or [])[:2])
    return f"""
    <article class="story-card">
      <a href="{href}" class="sc-media">{media}</a>
      <div class="sc-body">
        <div class="sc-meta">{law_tag(s.get("law"))}{chips}</div>
        <h3><a href="{href}">{inline(s["title"])}</a></h3>
        <p>{inline(s.get("excerpt"))}</p>
        <a class="sc-more" href="{href}">শেষ লাইনটা পড়ুন →</a>
      </div>
    </article>"""


def book_mock(b, size=""):
    if b.get("cover_url"):
        return f'<div class="book-mock has-img {size}"><img src="{safe_url(b["cover_url"])}" alt="{esc(b["title"])}"></div>'
    return f"""
    <div class="book-mock {size}">
      <div class="bm-frame">
        <span class="bm-mark">— sus.lessons —</span>
        <span class="bm-title">{esc(b["title"])}</span>
        <span class="bm-rule"></span>
        <span class="bm-bn">{esc(b.get("title_bn"))}</span>
        <span class="bm-author">{esc(b.get("author"))}</span>
      </div>
    </div>"""


def buy_buttons(b):
    return "".join(
        f'<a class="btn btn-gold" href="{safe_url(a["url"])}" target="_blank" rel="sponsored noopener">{esc(a.get("store"))}-এ কিনুন ↗</a>'
        for a in (b.get("affiliate") or []) if a.get("url")
    )


def book_card(b, count=0):
    href = f"/book/{esc(b['slug'])}"
    buy = buy_buttons(b)
    n = f'<span class="chip">{bn(count)}টা Story</span>' if count else ""
    return f"""
    <article class="book-card">
      <a href="{href}">{book_mock(b)}</a>
      <div class="bc-body">
        <p class="bc-author">{esc(b.get("author"))}</p>
        <h3><a href="{href}">{esc(b["title"])}</a></h3>
        <p class="bc-bn">{esc(b.get("title_bn"))}</p>
        <div class="bc-actions">{n}{'<span class="chip chip-free">Free PDF</span>' if b.get("pdf_url") else ""}</div>
        {f'<div class="bc-buy">{buy}</div>' if buy else ""}
      </div>
    </article>"""


def laws_list(b, limit=None):
    laws = (b.get("laws") or [])[:limit]
    if not laws:
        return ""
    return '<ul class="laws">' + "".join(f"<li>{law_tag(l.get('no'))}<b>{esc(l.get('name'))}</b><span>{esc(l.get('line'))}</span></li>" for l in laws) + "</ul>"


def end_card(line, sub="এমন আরও stories-এর জন্য"):
    return f"""
    <section class="end-card">
      <div class="end-frame">
        {WORDMARK}
        <p class="end-line">{inline(line)}</p>
        <span class="end-rule"></span>
        <p class="end-sub">{esc(sub)}</p>
        <button class="follow-pill" type="button" data-follow>{avatar(34)}<span>Follow করুন <b>sus.lessons</b></span></button>
      </div>
    </section>"""


# ── হেডার / ফুটার (JS চালু হলে ui.js একই জিনিস আবার আঁকে) ───────────────────────────
NAV = [("/", "Home"), ("/stories.html", "Stories"), ("/books.html", "Books"), ("/favourite-books", "My Favourites"), ("/free", "Free e-Books")]
LEGAL = [("/about.html", "About us"), ("/contact.html", "Contact"), ("/privacy.html", "Privacy Policy"), ("/terms.html", "Terms &amp; Conditions"), ("/refund.html", "Refund Policy"), ("/disclosure.html", "Affiliate Disclosure")]


def header(current=""):
    cur = ' aria-current="page"'
    links = "".join(f'<a href="{h}"{cur if h == current else ""}>{l}</a>' for h, l in NAV)
    return f"""
      <div class="wrap bar">
        <a class="brand" href="/" aria-label="sus.lessons Home">{avatar(40)}{WORDMARK}</a>
        <button class="menu-btn" aria-label="Menu" aria-expanded="false"><span></span><span></span></button>
        <nav class="nav">{links}<button class="pill pill-maroon nav-follow" type="button" data-follow>Follow করুন</button></nav>
      </div>"""


def footer(settings):
    social = "".join(
        f'<a href="{safe_url(settings.get(k))}" target="_blank" rel="noopener">{l}</a>'
        for k, l in (("instagram", "Instagram"), ("youtube", "YouTube"), ("facebook", "Facebook")) if settings.get(k)
    )
    return f"""
      <div class="wrap foot">
        <div><div class="foot-brand">{avatar(36)}{WORDMARK}</div><p>{inline(settings.get("tagline"))}</p></div>
        <nav class="foot-nav">{"".join(f'<a href="{h}">{l}</a>' for h, l in NAV)}{social}</nav>
      </div>
      <nav class="wrap foot-legal" aria-label="Policy ও Contact">{"".join(f'<a href="{h}">{l}</a>' for h, l in LEGAL)}</nav>
      <div class="wrap foot-small">
        <small>© {bn(TODAY[:4])} sus.lessons · #sus_lessons</small>
        <small>কিছু link affiliate — সেখান থেকে কিনলে আপনার খরচ বাড়ে না, আমরা সামান্য commission পাই।</small>
      </div>"""


def page(*, path, title, desc, main, settings, index=True, image="", ld=None, og_type="article", current=""):
    canon = f"{SITE}{path}"
    image = image or f"{SITE}/assets/brand/avatar.jpg"
    ld_tag = f'\n  <script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>' if ld else ""
    return f"""<!doctype html>
<html lang="bn" data-root="/">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{esc(title)} · sus.lessons</title>
  <meta name="description" content="{esc(desc)}">
  {'<link rel="canonical" href="' + canon + '">' if index else '<meta name="robots" content="noindex, follow">'}
  <meta property="og:type" content="{og_type}">
  <meta property="og:title" content="{esc(title)}">
  <meta property="og:description" content="{esc(desc)}">
  <meta property="og:url" content="{canon}">
  <meta property="og:image" content="{esc(image)}">
  <meta property="og:site_name" content="sus.lessons">
  <meta name="theme-color" content="#3E2228">
  <link rel="icon" href="/assets/brand/avatar.jpg">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Anek+Bangla:wght@400;500;600;700&family=Lora:ital,wght@0,500;0,600;1,500;1,600&family=Tiro+Bangla&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/assets/css/site.css?v={VER}">
  <script defer src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js"></script>
  <script type="module" src="/assets/js/legal.js?v={VER}"></script>{ld_tag}
  {ADS if index else ""}
</head>
<body>
  <!-- এই পাতা tools/build.py বানিয়েছে — হাতে বদলালে পরের build-এ মুছে যাবে -->
  <header id="site-header">{header(current)}</header>
  {main}
  <footer id="site-footer">{footer(settings)}</footer>
</body>
</html>
"""


# ── ডেটা ───────────────────────────
row = rows("settings", "select=value&key=eq.site")
settings = (row[0]["value"] if row else {}) or {}
settings.setdefault("tagline", "গল্পের ==শেষ লাইনেই== আসল শিক্ষা")
stories = rows("stories", f"select=*&published=eq.true&type=eq.blog&published_at=lte.{NOW}&order=published_at.desc")
books = rows("books", "select=*&published=eq.true&order=sort.asc")
book_by = {b["slug"]: b for b in books}
by_book = {}
for s in stories:
    by_book.setdefault(s.get("book_slug") or "", []).append(s)
good = lambda s: text_len(s.get("body")) >= MIN_CHARS

ORG = {"@type": "Organization", "name": "sus.lessons", "url": SITE, "logo": f"{SITE}/assets/brand/avatar.jpg"}

# ── গল্পের পাতা ───────────────────────────
for d in ("story", "book"):
    shutil.rmtree(ROOT / d, ignore_errors=True)
    (ROOT / d).mkdir()

for i, s in enumerate(stories):
    book = book_by.get(s.get("book_slug"))
    tags = "".join(f'<a class="chip" href="/stories.html?tag={esc(urllib.parse.quote(t))}" style="text-decoration:none">{esc(t)}</a>' for t in (s.get("tags") or []))
    callout = ""
    if book:
        law = f" · LAW {esc(str(s['law']).zfill(2))}" if s.get("law") else ""
        callout = f"""
      <a class="book-callout" href="/book/{esc(book['slug'])}">
        {book_mock(book)}
        <div>
          <span class="eyebrow">From the book{law}</span>
          <h3>{esc(book['title'])}</h3>
          <p>{esc(book.get('author'))} · {esc(book.get('title_bn'))}</p>
        </div>
      </a>"""
    cover = f'<div class="read-cover"><img src="{safe_url(s["cover_url"])}" alt=""></div>' if s.get("cover_url") and not VIDEO_SHOT.search(s["cover_url"]) else ""
    # আগে একই বইয়ের গল্প, তারপর সাম্প্রতিক
    same = [x for x in by_book.get(s.get("book_slug") or "", []) if x["slug"] != s["slug"]] if s.get("book_slug") else []
    rest = [x for x in stories if x["slug"] != s["slug"] and x not in same]
    nxt = (same + rest)[:3]
    newer = stories[i - 1] if i > 0 else None
    older = stories[i + 1] if i + 1 < len(stories) else None
    pager = "".join(
        f'<a class="btn btn-ghost" href="/story/{esc(x["slug"])}">{lbl} {inline(x["title"])}</a>'
        for x, lbl in ((older, "← আগের Story:"), (newer, "পরের Story: →")) if x
    )
    main = f"""<main id="story">
    <header class="read-head wrap">
      <div class="sc-meta">{law_tag(s.get("law"))}{tags}</div>
      <h1>{inline(s["title"])}</h1>
      {f'<p class="lede">{inline(s["excerpt"])}</p>' if s.get("excerpt") else ""}
      <div class="byline">{avatar(30)}<span>sus.lessons · <time datetime="{esc(ist_day(s.get("published_at")))}">{fmt_date(s.get("published_at"))}</time></span></div>
    </header>
    {cover}
    <article class="prose">
{render_body(s.get("body"))}
    </article>
    {callout}
    <div class="wrap">{end_card(s["last_line"]) if s.get("last_line") else ""}</div>
  </main>
  <div class="wrap">
    {f'<nav class="hero-actions" style="justify-content:center;flex-wrap:wrap;margin:10px 0 30px" aria-label="আরও Stories">{pager}</nav>' if pager else ""}
    <section class="section" style="padding-top:0">
      <div class="section-head"><div><span class="eyebrow">Read next</span><h2>আরও Stories</h2></div><a class="section-link" href="/stories.html">সব Stories →</a></div>
      <div class="story-grid">{"".join(story_card(x) for x in nxt)}</div>
    </section>
  </div>"""
    ld = {
        "@context": "https://schema.org",
        "@type": "Article",
        "headline": plain(s["title"]),
        "description": plain(s.get("excerpt")),
        "inLanguage": "bn",
        "datePublished": ist_day(s.get("published_at")),
        "dateModified": ist_day(s.get("updated_at") or s.get("published_at")),
        "author": ORG,
        "publisher": ORG,
        "mainEntityOfPage": f"{SITE}/story/{s['slug']}",
        "image": s.get("cover_url") or f"{SITE}/assets/brand/avatar.jpg",
        "keywords": ", ".join(s.get("tags") or []),
    }
    if book:
        ld["about"] = {"@type": "Book", "name": book["title"], "author": {"@type": "Person", "name": book.get("author")}}
    (ROOT / "story" / f"{s['slug']}.html").write_text(
        page(path=f"/story/{s['slug']}", title=plain(s["title"]), desc=plain(s.get("excerpt")) or plain(s.get("last_line")),
             main=main, settings=settings, index=good(s), ld=ld, current="/stories.html"),
        encoding="utf-8", newline="\n",
    )

# ── বইয়ের পাতা ───────────────────────────
for b in books:
    its = by_book.get(b["slug"], [])
    buy = buy_buttons(b)
    free = f'<div class="free-box"><p>এই বইটা Free — PDF Download করুন।</p><a class="btn btn-maroon" href="{safe_url(b["pdf_url"])}" download>⬇ Free Download</a></div>' if b.get("pdf_url") else ""
    lessons = ""
    if its:
        lessons = '<section class="section"><div class="section-head"><div><span class="eyebrow">Lessons in one line</span><h2>এই বইয়ের শিক্ষা — গল্পের শেষ লাইনে</h2></div></div><ul class="laws">' + "".join(
            f'<li><b><a href="/story/{esc(x["slug"])}">{inline(x["title"])}</a></b><span>{inline(x.get("last_line"))}</span></li>' for x in its if x.get("last_line")
        ) + "</ul></section>"
    main = f"""<main class="wrap" id="book">
    <section class="book-hero">
      {book_mock(b, "lg")}
      <div>
        <p class="bc-author">{esc(b.get("author"))}</p>
        <h1>{esc(b["title"])}</h1>
        {f'<p class="bn-title">{esc(b["title_bn"])}</p>' if b.get("title_bn") else ""}
        {f'<p class="hook">{inline(b["hook"])}</p>' if b.get("hook") else ""}
        <p class="lede">{inline(b.get("description"))}</p>
        {laws_list(b)}
        {free}
        {f'<div class="buy-row">{buy}</div>' if buy else ""}
      </div>
    </section>
    {f'<section class="section"><div class="section-head"><div><span class="eyebrow">Stories from this book</span><h2>এই বইয়ের {bn(len(its))}টা Story</h2></div></div><div class="story-grid">{"".join(story_card(x) for x in its)}</div></section>' if its else ""}
    {lessons}
    {end_card("বই পড়ুন, গল্প দেখুন — ==শেষ লাইনটা মনে রাখুন।==")}
  </main>"""
    ld = {"@context": "https://schema.org", "@type": "Book", "name": b["title"], "alternateName": b.get("title_bn"),
          "author": {"@type": "Person", "name": b.get("author")}, "description": plain(b.get("description")), "url": f"{SITE}/book/{b['slug']}"}
    (ROOT / "book" / f"{b['slug']}.html").write_text(
        page(path=f"/book/{b['slug']}", title=f"{b['title']} — {b.get('title_bn') or ''}".strip(" —"), desc=plain(b.get("description")),
             main=main, settings=settings, index=bool(its), ld=ld, og_type="book", current="/books.html"),
        encoding="utf-8", newline="\n",
    )


# ── পুরোনো পাতার ভেতরে আগে থেকে লেখা বসাও ───────────────────────────
def fill(name, parts):
    p = ROOT / name
    text = p.read_text(encoding="utf-8")
    for key, html in parts.items():
        text, n = re.subn(rf"(<!--build:{key}-->).*?(<!--/build:{key}-->)", lambda m: m[1] + html + m[2], text, flags=re.S)
        if not n:
            raise SystemExit(f"{name}: <!--build:{key}--> পাওয়া গেল না")
    p.write_text(text, encoding="utf-8", newline="\n")


featured = next((b for b in books if b.get("featured")), books[0] if books else None)
today_book = ""
if featured:
    today_book = f"""
      <div class="today">
        <div class="today-grid">
          <a href="/book/{esc(featured['slug'])}">{book_mock(featured, "lg")}</a>
          <div>
            <span class="eyebrow">Book of the day · {esc(featured.get('author'))}</span>
            <h2>{inline(featured.get('hook') or featured.get('title_bn'))}</h2>
            <p class="lede">{inline(featured.get('description'))}</p>
            {laws_list(featured, 3)}
            <div class="buy-row">{buy_buttons(featured)}<a class="btn btn-paper" href="/book/{esc(featured['slug'])}">এই বইয়ের Stories</a></div>
          </div>
        </div>
      </div>"""
fill("index.html", {
    "intro": esc(settings.get("intro", "")),
    "latest": "".join(story_card(s) for s in stories[:6]),
    "today": today_book,
    "shelf": "".join(book_card(b, len(by_book.get(b["slug"], []))) for b in books[:4]),
})
fill("stories.html", {"list": "".join(story_card(s) for s in stories)})
fill("books.html", {"shelf": "".join(book_card(b, len(by_book.get(b["slug"], []))) for b in books)})

# ── sitemap.xml ───────────────────────────
latest = max((ist_day(s.get("updated_at") or s.get("published_at")) for s in stories), default=TODAY)
urls = [
    ("/", latest, "daily", "1.0"),
    ("/stories.html", latest, "daily", "0.9"),
    ("/books.html", latest, "weekly", "0.8"),
    ("/favourite-books", "", "monthly", "0.7"),
    ("/free", "", "weekly", "0.6"),
    ("/barir-plan", "", "monthly", "0.7"),
    ("/dujoner-khata", "", "monthly", "0.7"),
    ("/chhokka-36", "", "monthly", "0.7"),
    ("/takar-hatekhori", "", "monthly", "0.7"),
    ("/kouto-bhora-songsar", "", "monthly", "0.7"),
    ("/about.html", "", "monthly", "0.5"),
    ("/contact.html", "", "yearly", "0.3"),
    ("/privacy.html", "", "yearly", "0.2"),
    ("/terms.html", "", "yearly", "0.2"),
    ("/disclosure.html", "", "yearly", "0.2"),
]
urls += [(f"/story/{s['slug']}", ist_day(s.get("updated_at") or s.get("published_at")), "monthly", "0.8") for s in stories if good(s)]
urls += [(f"/book/{b['slug']}", str(b.get("updated_at"))[:10], "monthly", "0.6") for b in books if by_book.get(b["slug"])]
body = "\n".join(
    f"  <url><loc>{SITE}{esc(u)}</loc>{f'<lastmod>{m}</lastmod>' if m else ''}<changefreq>{f}</changefreq><priority>{pr}</priority></url>"
    for u, m, f, pr in urls
)
(ROOT / "sitemap.xml").write_text(
    f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{body}\n</urlset>\n',
    encoding="utf-8", newline="\n",
)

thin = [s["slug"] for s in stories if not good(s)]
print(f"{len(stories)} story, {len(books)} book pages; sitemap {len(urls)} URL")
if thin:
    print(f"ছোট গল্প (noindex, sitemap-এ নেই — {MIN_CHARS}+ অক্ষর করলে আবার আসবে): {', '.join(thin)}")
empty = [b["slug"] for b in books if not by_book.get(b["slug"])]
if empty:
    print(f"গল্প ছাড়া বই (noindex): {', '.join(empty)}")
