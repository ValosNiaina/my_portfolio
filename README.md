# Valōs Niaina — Portfolio & Dashboard

Bilingual (EN/FR) portfolio with a private admin dashboard, a guided service-ordering flow and a PostgreSQL backend.

- **Stack:** Next.js 16 (App Router, TypeScript), Tailwind CSS v4, Framer Motion, Lenis, Drizzle ORM + PostgreSQL, S3-compatible image storage, Resend email.
- **Public site:** `/en/…` and `/fr/…` (visitors to `/` are sent to their saved or browser language).
- **Dashboard:** `/admin` (email + password, owner only, no public sign-up).

---

## 1. What the dashboard manages

| Module | What you can do |
| --- | --- |
| Overview | Published/draft projects, services, testimonials, new orders, availability |
| Orders | List and filter requests and contact messages, open details, change status (new / in progress / completed / cancelled), delete |
| Projects | Create, edit, delete, publish/unpublish, reorder; multiple images (upload, drag to reorder, alt text EN/FR), category, date, role, client, tools, external links, case-study text EN/FR |
| Services & pricing | Categories, subcategories and services (EN/FR), price display (fixed / “from” / on quote), price, delivery time, active/inactive, order |
| Testimonials | Create, edit, delete, publish/unpublish, optional photo. The section is hidden until one is published |
| Availability | Status (available / busy / unavailable), booking month and year, message EN/FR |
| Numbers & toolkit | “By the numbers” figures and the toolkit (Simple Icons slug, two-letter app tile, or uploaded logo) |
| Profile | Artist name, full name, role EN/FR, biography EN/FR, location, email, photo (upload / replace / remove) |
| Settings | Upwork, LinkedIn, WhatsApp, notification email, currency, default theme, site URL, change password |

Every change is saved to the database and refreshes the public pages immediately. No code change or redeploy is needed.

Rules built in: services without a price show **“On quote / Request a quote”**; projects need at least one image to be published; nothing unpublished (projects, testimonials) is visible publicly; empty social links are hidden.

---

## 2. Services you need (and what they cost)

| Service | Used for | Free plan (checked Dec 2026) | Notes |
| --- | --- | --- | --- |
| **Netlify** | Hosting, serverless functions | 300 credits / month. A production deploy costs 15 credits, bandwidth 20 credits/GB, compute 10 credits/GB-hour | If credits run out on the free plan, the site is **paused until next month**. Dashboard edits do not trigger deploys, only `git push` to `main` does. Keep pushes to a minimum. |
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

---

## 4. Deploy on Netlify (same GitHub repository)

1. Netlify → **Add new site → Import from Git → GitHub →** `ValosNiaina/my_portfolio`, branch `main`.
2. Build settings are read from `netlify.toml` (`npm run build:netlify`: migrate → seed → build).
3. **Site settings → Environment variables:** add every variable from `.env.example` (mark the keys and passwords as secret). Never commit them.
4. Deploy. Test on the `*.netlify.app` URL: open `/admin`, sign in, upload a photo, place a test order.
5. In Dashboard → Settings, set **Site URL** to the Netlify URL (or your domain).
6. Only then replace the GitHub Pages link where you share it.

**Rollback:** GitHub Pages keeps serving the static preview from the `gh-pages` branch, independent of Netlify. In Netlify, *Deploys → (older deploy) → Publish deploy* restores any previous version instantly.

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
| `ORDER_NOTIFY_EMAIL` | optional | Overrides the dashboard notification email |
| `MAIL_CONFIRM_CLIENT` | optional | `1` = send clients a confirmation (needs a verified domain) |

---

## 6. Security

- Passwords hashed with bcrypt (cost 12); sessions are random 256-bit tokens stored as SHA-256 hashes in the database, in an `HttpOnly`, `SameSite=Lax`, `Secure` cookie, valid 7 days; sign-out deletes the session.
- Login is rate-limited (5 attempts / 15 min per IP and per email). Orders and contact messages are rate-limited per IP and have a honeypot field.
- Every dashboard page, server action and upload route checks the session in the database (the proxy redirect is only a shortcut).
- All input is validated with Zod on the server. Order prices are always recalculated from the database.
- Uploads are decoded with `sharp` (not trusted by file name/type), size-limited and re-encoded.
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
