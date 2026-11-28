"""_drafts/stories/*.md → _drafts/stories.json (অ্যাডমিনের "ড্রাফট ইমপোর্ট" বোতামের জন্য)

    python tools/drafts.py                                  # সব খসড়া (অপ্রকাশিত)
    python tools/drafts.py --start 2026-11-05 --per-day 2   # নির্ধারিত: ফাইলের ক্রমে দিনে ২টা করে, এলোমেলো সময়ে

নির্ধারিত গল্প সাইটে আসে তার সময়ে (data.js পরের সময়ের গল্প লুকিয়ে রাখে; GitHub Action প্রতি ঘণ্টায় পাতা বানায়)।
দিনের গল্পগুলো আলাদা আলাদা সময়-জানালায় পড়ে (২টা হলে সকাল ৮টা–দুপুর ৩টা আর দুপুর ৩টা–রাত ১০টা, ভারতের সময়)।

প্রতিটা .md ফাইলের শুরুতে --- এর মাঝে slug, title, excerpt, last_line, book_slug, law, tags (কমা দিয়ে)।
তারপর গল্পের body — সাইটের নিয়মে (• সময়, ~ অতীত, @নাম: সংলাপ, > উক্তি, ## শিরোনাম, - তালিকা, ==হাইলাইট==, **বোল্ড**)।
"""
import argparse
import json
import random
import re
from datetime import date, datetime, time, timedelta, timezone
from pathlib import Path

ap = argparse.ArgumentParser()
ap.add_argument("--start", help="প্রথম দিনের তারিখ YYYY-MM-DD")
ap.add_argument("--per-day", type=int, default=2)
ap.add_argument("--seed", type=int, help="একই এলোমেলো সময় আবার পেতে")
ap.add_argument("--src", default="_drafts/stories", help="খসড়ার ফোল্ডার")
ap.add_argument("--out", default="_drafts/stories.json")
args = ap.parse_args()
start = date.fromisoformat(args.start) if args.start else None
rng = random.Random(args.seed)
IST = timezone(timedelta(hours=5, minutes=30))
FIRST, LAST = 8 * 60, 22 * 60  # সকাল ৮টা থেকে রাত ১০টা


def slot_time(day, i, n):
    """দিনের i-তম গল্পের এলোমেলো সময় — দিনটাকে n ভাগে ভাগ করে i-তম ভাগের ভেতরে"""
    span = (LAST - FIRST) // n
    lo = FIRST + i * span
    m = rng.randint(lo + 15, lo + span - 15)
    return datetime.combine(day, time(m // 60, m % 60), IST).isoformat()

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / args.src
out = []
for f in sorted(SRC.glob("*.md")):
    text = f.read_text(encoding="utf-8").replace("\r", "")
    m = re.match(r"^---\n(.*?)\n---\n(.*)$", text, re.S)
    if not m:
        raise SystemExit(f"{f.name}: --- হেডার পাওয়া গেল না")
    meta = {}
    for line in m.group(1).splitlines():
        k, _, v = line.partition(":")
        meta[k.strip()] = v.strip()
    story = {
        "slug": meta["slug"],
        "title": meta["title"],
        "excerpt": meta.get("excerpt", ""),
        "last_line": meta.get("last_line", ""),
        "book_slug": meta.get("book_slug") or None,
        "law": meta.get("law", ""),
        "tags": [t.strip() for t in meta.get("tags", "").split(",") if t.strip()],
        "cover_url": meta.get("cover_url", ""),
        "body": m.group(2).strip(),
    }
    if start:
        story["published"] = True
        n = len(out)
        story["published_at"] = slot_time(start + timedelta(days=n // args.per_day), n % args.per_day, args.per_day)
    words = len(re.findall(r"\S+", story["body"]))
    print(f"{f.name}: {story['slug']} — {words} শব্দ{' — ' + story['published_at'] if start else ''}")
    out.append(story)

dest = ROOT / args.out
dest.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"→ {dest} ({len(out)}টা গল্প)")
