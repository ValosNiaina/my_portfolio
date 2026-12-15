# Valōs Niaina — Portfolio & Dashboard

Bilingual (EN/FR) portfolio with a private admin dashboard, a guided service-ordering flow and a PostgreSQL backend.

- **Stack:** Next.js 16 (App Router, TypeScript), Tailwind CSS v4, Framer Motion, Lenis, Drizzle ORM + PostgreSQL, S3-compatible image storage, Resend email.
- **Public site:** `/en/…` and `/fr/…` (visitors to `/` are sent to their saved or browser language).
- **Dashboard:** `/admin` (email + password, owner only, no public sign-up).

---

## 1. What the dashboard manages

The dashboard is available in **English and French**: use the EN / FR switch at the bottom of the sidebar (in the menu on mobile). The choice is remembered on that browser for a year; the first visit follows the browser language. Texts live in `src/lib/admin/i18n-fr.ts`, keyed by their English wording. Content you type (project titles, services…) keeps its own EN and FR fields.

| Module | What you can do |
| --- | --- |
| Overview | Published/draft projects, services, testimonials, new orders, availability |
| Notifications | Bell at the top of every dashboard page with the unread count and the latest events; full page with filters (all / unread, orders / messages / email problems), mark read or unread, mark all as read. A notification is created for each new order, each contact message and each owner email that Resend refused. Opening an order marks its notifications as read; deleting an order deletes them; read notifications older than 90 days are removed. The bell refreshes every minute while the tab is open |
| Activity log | System & maintenance → Activity log: every change made in the dashboard (create, edit, publish, delete, reorder, order status, settings, promotions, statistics and reactions deleted), sign-ins, sign-outs, failed or blocked sign-ins, password and email changes, account setup. Each line shows who, when, the item and a short network code (keyed hash, never the full IP); edits show the changed fields before / after. Filters by date, module and action, 50 per page. Append-only (nothing in the dashboard can edit or delete it); kept 12 months. Passwords, tokens and the email typed in a failed sign-in are never stored |
| Backups | System & maintenance → Backups: one automatic backup a day plus “Back up now”; the 30 most recent are kept in the database (never in the public image bucket). Each backup holds settings/profile, services and prices, projects and images list, testimonials, brands, promotions, orders and messages, notifications and reactions; never the admin password, sessions, the activity log or raw visitor statistics. Download as `.json.gz` (keep it private: it contains client contact details), import a downloaded file, and restore after a preview of what changes and typing RESTORE / RESTAURER. A safety backup is made before every restore, and the restore runs in one transaction (all or nothing). Images removed in the dashboard are really deleted only after 30 days, so restored content finds its pictures |
| Website Analytics | Views, unique visitors, sessions, average engagement, visitors online now; chart by day / week / month (hour for today); Today, 7, 30, 90 days or custom dates; growth vs the previous period; top pages, sources, referring sites, countries, devices, browsers |
| Live visitors | Visitors with a page open in the last 5 minutes: country/city (approximate), device, current page, source, visit start, active/idle. Refreshes every 15 s |
| Visitor activity | Recent visits page by page; clicks and services viewed for visitors who accepted analytics; delete one visitor or all statistics |
| Potential clients | Everyone who sent the order form, with lead status (New, Contacted, In discussion, Converted, Not interested) and the activity that came before the request |
| Reactions | Visitors' reactions (❤️ 👍 🔥 👏 💡) on your profile and projects: totals, by reaction, most popular projects, daily/weekly/monthly trend, full history, spam signals; filter by item, reaction and date; remove a reaction or everything from one network |
| Orders | List and filter requests and contact messages, open details, change status (new / in progress / completed / cancelled), delete |
| Email templates | Business management → Email templates: reusable emails FR/EN with variables ({name}/{nom}, {reference}/{référence}, {services}, {request_date}/{date_demande}, {my_name}/{mon_nom}, {my_email}/{mon_email}, {website}/{site}), live preview, test email to yourself. On a request page, “Reply by email” lets you pick a template, edit it and check the preview before sending (recipient = the request's email; max 30 emails/hour). Every email is logged (kept 12 months). The template “Request received” is the automatic confirmation sent when MAIL_CONFIRM_CLIENT=1 |
| Quotes (PDF) | Business management → Quotes, or “Create a quote” on a request page (lines are prefilled from the request). Numbered D-YYYY-0001, FR or EN, EUR or Ariary, per-line and global discounts; totals are always recomputed on the server. Download the PDF, send it by email with the template “Quote sent” (needs Resend), or “Mark as sent” and share the client link yourself (e.g. WhatsApp). The client link is signed, expires 30 days after the validity date and is revoked when the quote is reopened. Mark accepted/refused (accepted = request converted). Fill the quote settings (validity, conditions FR/EN, your details, payment details) before the first quote: nothing is invented |
| Revenue | Business management → Revenue: record each payment you receive by hand (date, amount, currency, method; linked to an accepted quote or not). Totals per month and per currency (Ariary and euros are never added together or converted), chart, accepted quotes not fully paid, quotes awaiting an answer, CSV export per year. The overview “Revenue” card shows the payments received this year. A payment can't exceed what is still due on its quote; a quote with payments can't go back to draft |
| Subscriptions | Business management → Subscriptions: create monthly plans (name and content EN/FR, international price and Ariary price set separately, optional number of requests per month); a plan is shown on the Services page only when switched on. Visitors send a subscription request (nothing is paid online; the price comes from the plan on the server for their market). You agree the start and payment with the client, then activate it: one month is created per period with a payment reminder; record each payment by hand (it appears in Revenue), count the requests used, pause, resume or end. A subscription with recorded payments can't be deleted, only ended |
| Call booking | Business management → Call booking: set your opening hours (Madagascar time), call length, break between calls, minimum notice, how far ahead, days off, and how the call happens (FR/EN). Off by default; when on, visitors get a “Book a call” page (/en/book, /fr/book, linked from Contact) with free times shown in their own time zone. Slots are computed and re-checked on the server (one booking per slot, rate limit, honeypot). You confirm, cancel, note or mark done each call; you get a notification (and an email if Resend is set). Emails to the client use the templates “Call booked”, “Call confirmed” (with a .ics calendar file) and “Call cancelled”; the client can see or cancel the call from a signed private link |
| Follow-up reminders | Business management → Follow-up reminders: reminders for you only (nothing is ever sent to a client). Add one from this page, or on a request or a quote (“Reminders” card). Lists: overdue, today, upcoming, done; postpone (tomorrow / +1 week), mark done, delete; sidebar badge = due today or overdue. Automatic suggestion when a sent quote has no answer after N days (default 3, can be turned off); it closes itself when the quote gets an answer. Every morning (07:00 Madagascar, Vercel Cron) one notification and one recap email to you when something is due |
| Media library | Portfolio management → Media library: every image, PDF (max 20 MB) and short MP4/WebM video in one place. Images uploaded from any other page appear here automatically; the first visit lists the files already stored. Search by name, alt text or tag, filter by type or tag, alt text FR/EN, tags, copy the address. “Used in” shows where a file appears on the site; a file in use can't be deleted (the server checks again), “Replace” swaps it everywhere at once. Deleted files go to the trash for 30 days. Image fields in the other pages get a “From the library” button. Long videos are better on YouTube or Vimeo |
| CV & portfolio PDF | Portfolio management → CV & portfolio PDF: upload your own CV and portfolio as PDF, one per language (or pick a PDF already in the media library); replace or take offline at any time. “Download my CV” / “Portfolio PDF” buttons appear in About and in the footer only when a file is online; if one language is missing, the other language's file is offered with its language shown. PDFs (here and in the media library) are refused if they are not real PDFs, are password-protected, or contain scripts, attached files or interactive media. Downloads are counted per day with nothing stored about the visitor (bots and link previews not counted) |
| Client projects (feedback & approval) | Client relations → Client projects: a private review space per client project (never shown on the public site). Add deliverables and upload versions (image, PDF or short video; stored privately, not in the media library). Create a private link (7 to 90 days; only a hash is kept, the link is shown once; a new link replaces the old one; it can be disabled) and copy it or email it with the “Review link” template. On the link the client sees the deliverables in their language, comments (optionally pinned on the image), and approves a version (name + confirmation) or asks for changes. Every decision is kept with name, date and version (Approval history). You get a notification and, if switched on in Settings, an email. Closing a project makes the page read-only. Client actions are rate-limited; the page is not indexed and sends no referrer |
| Project images | On a project page, the images that are not placed in the text are shown after it in an editorial grid (groups of up to 5: one large image, a column of smaller ones, a wide one; every other group mirrored; two by two on phones). A click opens the whole image in a viewer (previous / next, arrow keys, Esc) |
| Projects | Create, edit, delete, publish/unpublish, reorder; multiple images (upload, drag to reorder, alt text EN/FR), category, date, role, client, tools, external links, case-study text EN/FR, optional search title/description; "Case study" layout adds structured sections (objectives, challenges, process, solution) and measured results with an optional source, filter projects vs case studies |
| Services & pricing | Categories, subcategories and services (EN/FR), price display (fixed / “from” / on quote), price, delivery time, active/inactive, order |
| Testimonials | Create, edit, delete, publish/unpublish, optional photo. The section is hidden until one is published |
| FAQ | Questions and answers EN/FR, optional category, order, publish/unpublish, "also on home page". Shown as a keyboard-accessible accordion on Services (all published, with FAQPage structured data) and on the home page (chosen ones). Hidden until one is published; nothing is pre-filled |
| Availability | Status (available / busy / unavailable), booking month and year, message EN/FR |
| Numbers & toolkit | “By the numbers” figures and the toolkit (Simple Icons slug, two-letter app tile, or uploaded logo) |
| Profile | Artist name, full name, role EN/FR, biography EN/FR, location, email, photo (upload / replace / remove) |
| Settings | Upwork, LinkedIn, WhatsApp, notification email, which events also send an email (orders / messages), currency, default theme, site URL, change password |
| SEO settings | Home title and description EN/FR (with Google and social previews), share image (or a generated card per page), indexing on/off, Google Search Console code. Each project has optional search title/description. The site serves /sitemap.xml (both languages, hreflang + x-default, sample projects left out), /robots.txt (dashboard and API blocked; preview deployments never indexed), structured data (Person, ProfessionalService, CreativeWork, FAQPage) and generated share images (/api/og) |

Every change is saved to the database and refreshes the public pages immediately. No code change or redeploy is needed.

Rules built in: services without a price show **“On quote / Request a quote”**; projects need at least one image to be published; nothing unpublished (projects, testimonials) is visible publicly; empty social links are hidden.

---

## 2. Services you need (and what they cost)

| Service | Used for | Free plan (checked Dec 2026) | Notes |
| --- | --- | --- | --- |
| **Vercel** (Hobby) | Hosting, serverless functions | 100 GB bandwidth, 1M function invocations, 4 CPU-hours, 1M CDN requests / month; 100 deploys / day | If a limit is exceeded, Vercel can **pause the account for up to 30 days**. The Hobby plan is for *personal or non-commercial use* only (Vercel Terms §4). A site that takes paid client orders may count as commercial: Vercel Pro costs 20 USD / month. Requests are limited to 4.5 MB, so the dashboard sends larger images in 3.5 MB pieces (up to 25 MB per image by default). |
| **Neon** | PostgreSQL + image storage | 1 GB database, 100 CU-hours compute / month, 5 GB object storage | The database sleeps after 5 min idle; the first request after that takes ~0.5–1 s. |
| **Resend** | Order notification email | 3,000 emails / month, 100 / day | Without a verified domain Resend can only send **to your own Resend account email**. Client confirmation emails need a domain you own (a domain costs ~10–15 USD/year). |

Prices and limits change: check each provider's pricing page before relying on them.

Alternatives that work without code changes: Cloudflare R2 or Supabase Storage for images (S3-compatible), any PostgreSQL host for the database.

---

## 3. First-time setup

### 3.1 Database (Neon)
1. Create a Neon project (region close to Madagascar, e.g. Frankfurt).
2. Copy the **pooled** connection string → `DATABASE_URL`, and the **direct** one → `DATABASE_URL_UNPOOLED`.

### 3.2 Image storage (Neon Object Storage)
1. In the Neon project, create a bucket and set its access to **public read**.
2. Create access keys. Set `STORAGE_DRIVER=s3`, `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION` (as shown by Neon), and `S3_PUBLIC_BASE_URL` (the bucket's public URL).
3. Images are checked, resized to max 2400 px, stripped of metadata and converted to WebP on upload.

### 3.3 Email (Resend)
1. Create an API key → `RESEND_API_KEY`.
2. Until you verify a domain: `MAIL_FROM="Portfolio <onboarding@resend.dev>"` and set the notification email (Dashboard → Settings) to the email of your Resend account.
3. After verifying a domain: `MAIL_FROM="Valōs Niaina <orders@your-domain.com>"`, and `MAIL_CONFIRM_CLIENT=1` to also email clients.

Orders are **always saved in the dashboard**, even if email is not configured or fails.

### 3.4 Create the tables and your admin account (on your computer)
```bash
npm install
cp .env.example .env.local        # fill in DATABASE_URL (and DATABASE_URL_UNPOOLED)
npm run db:migrate                # creates the tables
npm run db:seed                   # adds your profile, services catalogue, numbers, toolkit (never overwrites)
npm run admin:create -- rakotoniainaherinavalona28@gmail.com
```
`admin:create` asks for a password (min. 12 characters) without showing it, and stores only a bcrypt hash. Run it again with the same email to reset a forgotten password.

**Images with Neon Object Storage:** if the Neon integration added `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` / `AWS_ENDPOINT_URL_S3` / `AWS_REGION`, no S3_* variables are needed. In the Neon Console → Object storage → New bucket, create a bucket named `portfolio` with access **public_read** (it cannot be changed later). Use `S3_BUCKET` to pick another name.

**No terminal?** Add `ADMIN_SETUP_TOKEN` (a secret of 16+ characters) in Vercel → Settings → Environment Variables, redeploy, then open `/admin/setup`: enter the code and choose your email and password. Remove the variable afterwards.

---

## 4. Deploy on Vercel (same GitHub repository)

1. Vercel → **Add New → Project → Import Git Repository →** `ValosNiaina/my_portfolio`, branch `main`. Framework: Next.js (detected).
2. The build command comes from `vercel.json` (`npm run build:vercel`: migrate → seed → build). Leave the other settings as they are.
3. **Database:** easiest is Vercel → **Storage → Create → Neon** (Marketplace). It creates the Neon database and adds `DATABASE_URL` and `DATABASE_URL_UNPOOLED` to the project automatically. You can also paste them from an existing Neon project.
4. **Settings → Environment Variables:** add the other variables from `.env.example` (storage, email) for *Production*. Never commit them.
5. Deploy. Test on the `*.vercel.app` URL: open `/admin`, sign in, upload a photo, place a test order.
6. In Dashboard → Settings, set **Site URL** to the Vercel URL (or your domain).
7. Only then replace the GitHub Pages link where you share it.

Every `git push` to `main` deploys automatically. Dashboard edits are live without a new deploy.

**Rollback:** GitHub Pages keeps serving the static preview from the `gh-pages` branch, independent of Vercel. In Vercel, *Deployments → (older deployment) → Promote to Production* restores any previous version instantly.

### GitHub Pages preview
`npm run build:pages` exports a static copy of the public pages (default content, no dashboard, forms in demo mode). It is published on the `gh-pages` branch at https://valosniaina.github.io/my_portfolio/. GitHub Pages cannot run the dashboard, database or email.

---

## 5. Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | Pooled PostgreSQL connection |
| `DATABASE_URL_UNPOOLED` | recommended | Direct connection for migrations |
| `STORAGE_DRIVER` | yes (`s3`) | `local` only for development |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_BASE_URL` | yes | Image storage |
| `RESEND_API_KEY`, `MAIL_FROM` | for email | Order and contact notifications |
| `CRON_SECRET` | recommended | 16+ letters/numbers. Lets Vercel Cron (`vercel.json`, 04:00 UTC = 07:00 Antananarivo, within the hour on Hobby) run the daily backup, image clean-up and the morning follow-up recap even when nobody signs in. Without it, these run when you open the dashboard (the recap from 07:00). |
| `ADMIN_SETUP_TOKEN` | optional | 16+ character code that unlocks `/admin/setup` to create the admin account or reset a forgotten password from the browser. Remove it after use. |
| `ORDER_NOTIFY_EMAIL` | optional | Overrides the dashboard notification email |
| `NEXT_PUBLIC_UPLOAD_MAX_MB` | optional | Largest image the dashboard accepts, in MB (default 25; SVG is always capped at 2 MB) |
| `MAIL_CONFIRM_CLIENT` | optional | `1` = send clients a confirmation (needs a verified domain) |

---

## 5b. Website analytics, live visitors and leads

**Why built in (and not Google Analytics or Vercel Web Analytics).** Vercel Web Analytics on the Hobby plan keeps one month of data and its API only gives page views and visitors (no sessions or engagement), so the 90-day view and several cards could not be filled. Google Analytics 4 needs a consent banner even for basic counts, a Google Cloud service account to read data back, and is blocked by many ad-blockers. The built-in tracker stores everything in your own Neon database, costs nothing extra and is shown only in the dashboard.

**How it counts.**
- Each page shown (including navigation inside the site) is one *view*. A heartbeat every 30 s measures the time the tab is visible.
- *Unique visitors* use an anonymous daily fingerprint: a SHA-256 hash of a secret, the date, the IP address and the browser. The IP is never stored and the hash changes every day, so the same person on two days counts twice.
- A *session* ends after 30 minutes without a view. *Online now* = a page open in the last 5 minutes.
- Country and city come from Vercel's network headers (approximate, no GPS).
- Not counted: bots, previews and local development, your own visits while you are signed in to the dashboard, browsers that send "Do Not Track" / Global Privacy Control.

**Consent.** Basic counts are anonymous and need no consent. A banner asks visitors whether they accept an optional random visitor ID (kept in their browser's local storage, not a cookie). Only with that ID are clicks on buttons such as "Order a service", "Contact", WhatsApp or Upwork and the services they looked at recorded, and linked to an order if they send one. "Decline" keeps them fully anonymous; "Privacy settings" in the footer lets them change their choice. The policy is at `/en/privacy` and `/fr/privacy`.

**Retention and deletion.** Statistics are deleted automatically after about 13 months. Orders stay until you delete them. In *Visitor activity* you can delete one visitor's data or all statistics.

**Check that real visits are recorded.** After deploying, open the site in a private window on your phone (not signed in to the dashboard), browse two or three pages, then open *Dashboard → Live visitors*: the visit appears within 15 seconds, and in *Website Analytics* under "Today".

| Variable | Default | Purpose |
| --- | --- | --- |
| `ANALYTICS_ENABLED` | on in Vercel production only | `0` turns tracking off; `1` turns it on elsewhere (e.g. local testing) |
| `ANALYTICS_COUNT_ADMIN` | off | `1` also counts your visits while signed in to the dashboard |

---

## 5c. Reactions

Visitors can react to the **About me** section and to each project (on its page) with ❤️ Love, 👍 Like, 🔥 Fire, 👏 Clap or 💡 Creative. One reaction per visitor and per item: clicking another one changes it, clicking the same one again removes it. Project cards on the Work page and on the home page show the total and the most used reactions; the project with the most reactions gets a "Most loved" label once it has at least 3 and a clear lead. Nothing is shown before real reactions exist.

- **Identity:** a random id is created in the visitor's browser (local storage) only when they click a reaction, so they can change it later. The server stores only a keyed hash of it, never shown publicly, and not linked to the analytics id.
- **Anti-spam (server side):** same-origin requests only, robots refused, input validated, project must exist and be published; per network (keyed hash of the IP, never the IP itself) 20 actions per minute and 40 per 10 minutes; per browser 25 per 10 minutes; at most 6 different browsers from one network on the same item per day. Refused attempts are logged and shown in *Dashboard → Reactions*.
- **Database:** tables `reactions` (unique on item + visitor, so duplicates are impossible) and `reaction_events` (history). History is kept about 13 months; network hashes are cleared after 90 days.

---

## 5d. Trusted brands

*Dashboard → Trusted brands* manages the "Brands that trusted my creativity." section on the home page.
- Add only companies you have really worked with, or that allowed you to show their logo. Publishing requires ticking that confirmation and a logo. Nothing is pre-filled; the section stays hidden until one brand is published.
- Logos: PNG, WebP or SVG (also JPG). SVGs containing scripts or links to outside files are refused; every logo is converted to an optimised WebP (transparent margins trimmed, max 1200×600). Replacing or deleting a logo deletes the old file.
- Each brand: name, official https:// link (opens in a new tab), optional description (EN/FR), optional date (YYYY or YYYY-MM), alt text, "white in dark theme" for dark logos, order (▲▼), publish / unpublish, preview in both themes.
- The section is a scrolling logo band (the logo grid was removed at your request on 2026-12-11; description and date are kept in the dashboard but not shown). Display: direction, speed, pause on hover, animation on phones. Visitors with "reduce motion" see a still row. Migration: `drizzle/0004_brands.sql` (applied by `build:vercel`).

## 5e. Background music

The track is `public/audio/background.mp3` (your MP3, re-encoded at 160 kbps). To change it, replace that file with another MP3 of the same name.
- Music is **on by default**, but browsers never allow sound before the visitor interacts with the page, so it starts softly on the visitor's first click, tap or key press. The speaker button in the header shows it as enabled until then.
- A visitor who turns it off is remembered on that browser and is not played to again unless they turn it back on.
- Volume is set in `src/lib/audio/ambient.ts` (`VOLUME`, 0 to 1).

## 5f. Image uploads

Every image field of the dashboard (project gallery, profile photo, testimonials, toolkit logos, trusted brands) uses the same uploader and the same server checks (`src/lib/images/`).

| Format | What is stored |
| --- | --- |
| JPEG, PNG, WebP, AVIF, GIF, BMP, ICO | optimised WebP (transparency kept; animated GIF/WebP stay animated; small PNG/BMP/ICO/GIF are stored lossless) |
| TIFF, HEIC / HEIF (iPhone photos) | WebP for the website, **plus the untouched original** next to it (`<name>.original.tiff/.heic`, download only) |
| SVG | kept as SVG (vector). Refused if it contains scripts, event handlers, entities, embedded content or links to outside files; comments and metadata are removed |

- The real format is read from the file's first bytes (the name and the browser-declared type must also look like an image). Each file is fully decoded on the server, so damaged files are refused. Photos are turned upright and their metadata (including GPS position) is removed. Images larger than needed are reduced (projects 2400 px, profile 1600 px, others 1200 px), never enlarged, and keep their proportions. Images over 120 megapixels are refused.
- Not supported (clear message shown): JPEG XL, PSD, PDF, EPS, RAW camera files. Animated PNG and multi-page TIFF keep their first frame/page only.
- Only a signed-in admin can upload (all three endpoints under `/api/admin/upload`). Pieces of unfinished large uploads are deleted after a day.

## 5g. Show or hide prices

*Dashboard → Services & pricing* has a **Show prices on the website** switch (saved in `settings.pricing`, applied at once to every public page, no redeploy).
- Hidden: the public catalogue is built without any price (`getCatalog()` in `src/lib/data.ts`), so no amount reaches the page, its source or any public response. Prices show as "On quote / Request a quote", the home pricing cards become "Tailored quotes" with *Request a quote* buttons, and description sentences that state an amount (e.g. "Pack of 10 from €250.") are left out. Order requests still work; the dashboard and the order email to you keep the real prices.
- Your prices in the database are never changed by the switch.
- When hidden, the text shown instead can be **Request a quote** or **Contact for pricing** (selector next to the switch). Hidden prices also hide promotions and the € / Ar switch, for every visitor.

## 5h. Madagascar / International prices and promotions

**Two markets.** Visitors in Madagascar see prices in Ariary (Ar), everyone else in the site currency (EUR). Each service has two separate prices in *Services & pricing*: **International price (EUR)** and **Madagascar price (Ar)**. They are never converted into each other; an empty price shows "On quote" in that market. Categories and subcategories can also have an optional "from" price per market.
- **Country**: read on the server from the `x-vercel-ip-country` header that Vercel adds to every request (IP geolocation done by Vercel; the IP itself is not read or stored, no GPS, no external API). Vercel overwrites this header, so a browser cannot fake it ([Vercel docs](https://vercel.com/docs/headers/request-headers)). Unknown country → international. Outside Vercel the header is only trusted in development (local tests).
- **No currency switch** (the owner asked for none, 2026-12-15): each visitor sees one currency, chosen automatically from their country; no cookie is read. Unknown country → EUR.
- **Ariary on/off** (*Services & pricing*, "Show Ariary prices to visitors in Madagascar"): when off, visitors in Madagascar see no price ("On quote", like hidden prices) and their orders are quote requests; the Ariary prices stay saved.
- Public pages are rendered per request (they depend on the visitor's market). Each visitor's page and its data contain only their market's prices; sentences in descriptions that state an amount in the other market's currency are left out.

**US dollars (display only).** Visitors in a country that uses the US dollar (United States and its territories, Ecuador, El Salvador, Panama, Timor-Leste, Micronesia, Marshall Islands, Palau, Caribbean Netherlands, Turks and Caicos, British Virgin Islands, Zimbabwe) see the EUR prices converted to USD: `USD = EUR price × EUR/USD rate`, rounded to whole dollars, promotions applied to the EUR price first. There is no USD price to edit and nothing is written to the EUR or Ariary prices.
- Rate: [Frankfurter](https://frankfurter.dev) (European Central Bank reference rates), with the ECB daily file as a backup; no API key. Asked again every 6 hours (when the site or dashboard is visited, and by the daily job). The last good rate and its date are kept; a rate older than 5 days, an invalid answer, the conversion switched off or a site currency other than EUR all mean international visitors see EUR, never a guessed rate.
- *Services & pricing → Exchange rate (USD)*: current rate, last successful update, provider, connection status, update rule, "Update the rate now", and the switch to turn USD display off.
- Orders, subscription requests and quotes made from a request store the displayed currency and amounts, the EUR prices they came from, the rate, its date, the provider and the time of conversion (`fx` column, migration `drizzle/0021_fx_usd.sql`), so later rate changes never alter them.
- Optional env for tests only: `FX_API_URL`, `FX_FALLBACK_URL`.

**Promotions** (*Dashboard → Promotions*): name, optional description (EN/FR), discount %, start and end (your local time, stored as UTC), market (all / Madagascar / international), all services or chosen services and subcategories, priority, "show end date", status.
- Status is computed: Draft and Disabled never apply; Enabled promotions are *Scheduled* before their start, *Active* between start and end, *Expired* after, with no manual step.
- Price = original × (1 − % / 100), rounded to a whole unit, never below 0. Only one promotion applies to a service (highest priority, then biggest discount); discounts never add up.
- Two enabled promotions that cover the same service, market and period with the **same** priority are refused; give one a higher priority or change dates/services/market.
- The website shows the original price struck through, the new price, a "-X%" badge, and the end date (a countdown in the last 48 hours) if chosen. Pages show the normal price again after the end, also without reload.
- **Orders**: prices, currency and discount are recalculated on the server from the database. Each order stores the currency, the market, whether prices were shown, and per service the original price, discount %, promotion id and name, so later price or promotion changes don't alter past orders. When prices are hidden the order is a quote request without prices.
- Migration `drizzle/0005_market_pricing.sql` adds the columns and the `promotions` table; existing prices become the international prices, unchanged. Madagascar prices start empty.

## 6. Security

- Passwords hashed with bcrypt (cost 12); sessions are random 256-bit tokens stored as SHA-256 hashes in the database, in an `HttpOnly`, `SameSite=Lax`, `Secure` cookie, valid 7 days; sign-out deletes the session.
- Login is rate-limited (5 attempts / 15 min per IP and per email). Orders and contact messages are rate-limited per IP and have a honeypot field.
- Every dashboard page, server action and upload route checks the session in the database (the proxy redirect is only a shortcut).
- All input is validated with Zod on the server. Order prices are always recalculated from the database.
- Uploads are decoded with `sharp` (not trusted by file name/type), size-limited and re-encoded.
- Analytics data is only served to the signed-in admin (`/api/admin/*` returns 401 otherwise); the collection endpoint accepts same-origin requests only.
- No secrets in client code; `.env*` files are git-ignored (except `.env.example`).

---

## 7. Editing code

| What | Where |
| --- | --- |
| Interface text (EN/FR): navigation, section titles, forms, errors, process steps | `src/i18n/dictionaries.ts` |
| Initial content used to seed the database | `src/content/defaults.ts` |
| Colours, light/dark theme | top of `src/app/globals.css` |
| Database tables | `src/db/schema.ts` → `npm run db:generate` → commit the new file in `drizzle/` |

Local development: start PostgreSQL, set `DATABASE_URL` and `STORAGE_DRIVER=local` in `.env.local`, then `npm run dev`.
