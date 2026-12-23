# sus.lessons — suslessons.in

A static site (GitHub Pages) with Supabase as the database and admin backend.

| Page | What it does |
|---|---|
| `index.html` | Home: hero, new stories, sliding stories, "আজকের বই" (book of the day), bookshelf |
| `stories.html` | All stories (list is pre-filled by `tools/build.py`) |
| `story/<slug>.html` (served as `/story/<slug>`) | One static page per story, **generated** by `tools/build.py` — full text in the HTML so Google/AdSense can read it. Old `story.html?s=slug` links still work but are `noindex` |
| `books.html` | Bookshelf (pre-filled by `tools/build.py`) |
| `book/<slug>.html` (served as `/book/<slug>`) | One static page per book with all its stories, **generated** by `tools/build.py`. Old `book.html?b=slug` is `noindex` |
| `free.html` (served as `/free`) | Free e-Books / PDFs: our own guides, direct download (list lives in `assets/js/free.js`). Old `/shop` and `product.html` links redirect here |
| `favourite-books.html` (served as `/favourite-books`) | "My Favourite Books": 3 hand-picked Bangla editions with Amazon affiliate links; content is static HTML, covers in `assets/img/fav/` |
| `bio.html` (served as `/bio`) | Link-in-bio page for Instagram/Facebook. Links and their order come from admin → Bio লিংক (`settings` row `bio`); until something is saved there, the defaults in `assets/js/bio-links.js` show |
| `dujoner-khata.html` (served as `/dujoner-khata`) | Landing page for দুজনের খাতা (₹19 PDF), **generated** by `C:/shesh_line_template/products/biyer_age/site/make.py`; product `dujoner-khata` in the `shop` function, file `dujoner-khata/Dujoner_Khata.pdf` in R2 |
| `contact.html` | Contact details + form (messages land in admin → মেসেজ) |
| `privacy.html`, `terms.html`, `refund.html`, `disclosure.html` | Legal pages; business name/email/address come from admin → সেটিংস |
| `admin/` | Admin panel for adding/editing stories, slides, books and settings |

## Connect it (one-time setup)

1. **Supabase**: open SQL Editor, paste and Run [`supabase/schema.sql`](supabase/schema.sql).
   - Authentication → Users → Add user (your email + password). That email must be in the `admins` table (the schema adds `maitys8289@gmail.com`).
   - Authentication → URL Configuration → Site URL `https://suslessons.in`, Redirect URL `https://suslessons.in/admin/`.
   - Project Settings → API → copy the Project URL and anon key into [`assets/js/config.js`](assets/js/config.js).
2. **GitHub**: push this folder to a repo, then Settings → Pages → Deploy from branch `main` / root. Custom domain: `suslessons.in`, then turn on Enforce HTTPS.
3. **Domain DNS** (at your domain registrar):
   - `A` records for `@`: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - `CNAME` for `www` → `<github-username>.github.io`
4. Open `https://suslessons.in/admin/`, log in, and click "নমুনা গল্প আর বই ইমপোর্ট করো" to import the sample content (or write your own).

Until Supabase is connected, the site shows the sample content from `assets/js/seed.js`.

## Selling a PDF bundle (`thalar-hisab.html` → Razorpay → `thanks.html`)

Flow: buy button (`data-buy="thalar-hisab"`, handled by `assets/js/shop.js`) → `shop` function creates a Razorpay order at the price written in `supabase/functions/shop/index.ts` (the site cannot change it) → Razorpay popup → `shop` checks the signature and the payment with Razorpay → `thanks.html?t=<token>` → a 10-minute signed link to the ZIP in the **private** `products` bucket, as many downloads as the buyer wants (counted in `orders.downloads`, never blocked). If the buyer's browser closes mid-way, `razorpay-webhook` still marks the order paid, and `thanks.html` lets them get the link back with the payment ID + the email/phone they paid with. A refund (`refund.processed`) turns the download off. Orders are in the `orders` table.

One-time setup:
1. SQL Editor → run [`supabase/schema.sql`](supabase/schema.sql) again (safe to re-run; adds `orders` and the private `products` bucket).
2. Storage → `products` → folder `thalar-hisab` → upload `Thalar_Hisab_Bundle.zip`.
3. Edge Functions → new function `shop` → paste [`supabase/functions/shop/index.ts`](supabase/functions/shop/index.ts). Uses the existing `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` secrets.
4. Edge Functions → `razorpay-webhook` → paste the updated [`index.ts`](supabase/functions/razorpay-webhook/index.ts) ("Verify JWT" stays off).
5. Razorpay Dashboard → Webhooks → the existing webhook → also tick `refund.processed`.

New product: add it to `PRODUCTS` in the `shop` function, upload its file under `products/`, and use `data-buy="<slug>"` on its page.

## Selling the house-plan service (`barir-plan.html` → `barir-plan-form.html`)

`barir-plan.html` is the short landing page; its buttons open `barir-plan-form.html` (`assets/js/barir-form.js`), which asks one question per screen (rooms, plot: `assets/js/plot.js`, surroundings, add-ons, contact, total) → `shop` function (`"barir-plan"` in `PRODUCTS`: price by number of floors (`tiers`) + chosen add-ons, priced on the server) → Razorpay → `barir-plan-thanks.html`. The answers are stored in `orders.details` and shown in admin → অর্ডার. Nothing is downloaded: the drawing is sent by hand on WhatsApp.

One-time setup: run `supabase/schema.sql` again (adds `orders.details`), then redeploy the `shop` function. Prices live in two places that must match: `PRODUCTS` in the function (what is charged) and `TIERS` / `ADDONS` in `assets/js/barir-form.js` (shown until the server answers). The page shows no price until the last form screen, on purpose.

Local preview: `python tools/serve.py` (opens on port 5500 and serves `/free` like GitHub Pages does).

After publishing or editing a story/book in admin, run `python tools/build.py` and push (the GitHub Action also runs it every night at 00:10 IST). It rebuilds `story/`, `book/`, the lists inside `index.html` / `stories.html` / `books.html`, and `sitemap.xml`. Don't edit files in `story/` or `book/` by hand. Stories under 1500 characters and books with no stories are built as `noindex` and left out of the sitemap (thin content).

AdSense: the ad script is only on pages with real content (home, stories, story/*, books, book/*, free, favourite-books, about) — not on legal, contact, redirect, 404 or `noindex` pages.

Scheduling stories: write drafts as `.md` files in a folder under `_drafts/`, then
`python tools/drafts.py --src _drafts/batch2 --out _drafts/batch2.json --start 2026-11-29 --per-day 2`
gives each story a random time (2 a day: one 08:00–15:00, one 15:00–22:00 IST). Import the JSON in admin → গল্প → ড্রাফট ইমপোর্ট (file), or → পেস্ট ইমপোর্ট (paste the JSON, or type its path such as `/_drafts/batch2.json` when the admin is opened from `python tools/serve.py` on localhost — use this inside the Claude app's browser, which can't open file pickers). `published_at` is a timestamp; a story stays hidden until that moment, and the hourly GitHub Action builds its page.

Before each push, run `python tools/bump.py`. It stamps a new `?v=` on every CSS/JS link and import, so visitors get the new files right away instead of a cached copy (GitHub Pages lets browsers cache for 10 minutes).

## Product files: Cloudflare R2 (since 21 Dec 2026)
Paid PDFs/ZIP are served from the R2 bucket `sus-products` by the Worker `sus-files` (https://sus-files.sus-digitals.workers.dev, code in [`cloudflare/files-worker.js`](cloudflare/files-worker.js), binding `FILES`), because Supabase Storage downloads went over the free egress limit. The `shop` function's `link` action returns `<worker>/<file>?t=<order token>`; the Worker asks `shop` (`check` action) whether that order is paid and owns the file, then streams it from R2. No secret keys. A new or changed product file must be uploaded to R2 with the same path as in `PRODUCTS`. Set `FILES_BASE = ""` in the function to fall back to Supabase signed links (the `products` bucket still has the files).

`thanks.html` downloads each file in 512 KB pieces with automatic retry and resume, one file at a time (iPhone uses a direct link). This needs the CORS headers in the Worker, so **deploy in this order: Worker, then the `shop` function, then push the site**.
