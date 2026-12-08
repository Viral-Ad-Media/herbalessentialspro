# Herbal Essentials Pro

A clean rebuild of herbalessentialspro.com. It replaces the compromised WordPress site with:

- **Next.js 15** (App Router) and **Tailwind CSS v4**
- **Neon Postgres** through **Drizzle ORM**
- **Better Auth** (email and password) for the admin area

## What came from the October 19, 2026 backup

- The brand palette and fonts (Poppins, Bad Script) from the Elementor kit
- The post slugs, so old URLs keep working (`/chamomile-tea-benefits`, and so on)
- About 155 images from the old posts, in `public/uploads/`, at the same paths as before. Each one was checked to be a real image with no embedded PHP or script.

Nothing executable was carried over. The database was missing, so the article text in `content/posts/` was **newly written** for the original topics.

## Local setup

```bash
cp .env.example .env    # fill in DATABASE_URL, BETTER_AUTH_SECRET, ADMIN_EMAILS
npm install
npm run db:migrate      # create/upgrade tables; loads the 20 starter posts if the DB is empty
npm run dev
```

To manage content, go to `/sign-in`, choose **Register** with an email listed in `ADMIN_EMAILS`, and then use `/admin`.
Sign-up is closed to every other email unless `ALLOW_SIGNUP=true`.

## Database

| Command | What it does |
|---|---|
| `npm run db:migrate` | Applies the SQL migrations in `drizzle/`, then loads the starter posts **only if the `post` table is empty**. On an existing database it runs a one-time content refresh (see below). It's safe to run any time. |
| `npm run db:seed` | Re-imports `content/posts/*.md` and **overwrites** posts with the same slug, including edits made in `/admin`. |
| `npm run seo:check` | Scores every `content/posts/*.md` file with the Rank Math analyzer. Add `-v` to list what each post is missing. |
| `npm run db:generate` | After changing `src/db/schema.ts`, writes a new migration file to `drizzle/`. Commit it. |

`npm run build` runs `db:migrate` first, so every Vercel deploy migrates the database automatically. The build skips migrations, with a warning, when `DATABASE_URL` is missing, or when `SKIP_DB_MIGRATE=1` is set. Set `SKIP_DB_MIGRATE=1` for Preview builds if they share the production database and you don't want them running migrations.

Pages read from the database on every request rather than at build time, so a build never needs a populated database.

**One-time content refresh.** The starter posts were rewritten for Rank Math (focus keywords, SEO title and description, 600+ words, internal and external links). On the first deploy of this version, any starter post that still has no focus keyword gets the new text. Its old text is saved as a revision, so you can restore it from **Posts → Revisions**. The refresh also adds `public/uploads` to the Media Library and recalculates every SEO score. It runs once and is recorded in the `setting` table as `content_version`.

## Admin dashboard (`/admin`)

A WordPress-style admin built into the app:

- **Posts and Pages:** list tables with filters, search, sorting, bulk edit (category, add/remove tags), trash, quick draft, autosave every 60 seconds, revisions with a diff and restore, and an auto 301 redirect when a published slug changes.
- **Rank Math SEO box:** focus keywords (first is primary), SEO title, meta description, Google preview, and a 0–100 score with the Rank Math checks plus the rules from the n8n workflows. Posts below **Rank Math SEO → Settings → minimum score** (80 by default) can't be published when enforcement is set to *block*, or are flagged when set to *warn*.
- **Content blocks** (shortcodes in the Markdown): `[product id="1"]`, `[gallery ids="1,2,3" columns="3"]`, `[columns][column]…[/column][/columns]`, `[button url="…"]…[/button]`, `[toc]`, `[embed url="…"]`. Each post has a **Show table of contents** switch.
- **Affiliate Products:** name, affiliate URL, product image linked to the URL, price, rating, badge, pros/cons and design controls (layout, colours, radius, shadow) with a live preview. Links use `rel="sponsored nofollow"`.
- **Media:** upload, edit alt text, crop/rotate/flip/scale (saved as a copy). Files are stored in Postgres up to 3 MB; set `BLOB_READ_WRITE_TOKEN` for uploads up to 500 MB through Vercel Blob.
- **Appearance:** header and footer menus, footer widgets.
- **Users:** Administrator, Editor, Author, Contributor and Subscriber, with WordPress's capabilities.
- **Tools:** export to JSON, import our JSON or a WordPress WXR export (Rank Math and Yoast meta is kept).
- **Redirections** (under Rank Math SEO): 301/302/307/410 with hit counts.
- **Lost your password?** emails through Resend when `RESEND_API_KEY` is set. Without it, the link is hidden and admins can set passwords from **Users**.

## Routing notes (`src/middleware.ts`)

- Redirects from **Rank Math SEO → Redirections** are checked first (cached for up to 30 seconds).
- `/YYYY/MM/DD/slug` redirects with a 301 to `/slug`, which was the old WordPress date permalink.
- `/hint/*`, `/humanityinternational/*`, `/wp-*` and any `*.php` path return **410 Gone**, so search engines drop the old phishing and spam URLs.

## Deploying (Vercel)

1. Import the repo. Under **Settings → Environment Variables**, add the following for Production (and Preview if you use it):

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | The Neon **pooled** connection string (`…-pooler…neon.tech/neondb?sslmode=require`) |
   | `BETTER_AUTH_SECRET` | A random 32+ character string. Generate one with `openssl rand -base64 32` |
   | `BETTER_AUTH_URL` | Your live URL, e.g. `https://herbalessentialspro.com`. If you leave it out, Vercel's production URL is used. |
   | `ADMIN_EMAILS` | Comma-separated emails allowed to create admin accounts |
   | `NEXT_PUBLIC_SITE_URL` | Same as `BETTER_AUTH_URL`; used for the sitemap and canonical links |
   | `RESEND_API_KEY` | Optional. Turns on "Lost your password?" emails ([resend.com](https://resend.com)) |
   | `RESEND_FROM` | Optional. Sender for those emails, on a domain verified in Resend |
   | `BLOB_READ_WRITE_TOKEN` | Optional. Added automatically when you connect a Vercel Blob store; allows uploads over 3 MB |

2. Redeploy. The build creates the tables and loads the starter posts on the first deploy.
3. Before pointing DNS at the new site, rotate any credentials from the old host (DB, FTP/cPanel, WordPress admins), because the old server was compromised.

## Automation API

`/api/automation` is a small JSON API for scheduled jobs: list and read articles, add affiliate products, update an article body, save a new draft, and refresh cached pages. It is off until `AUTOMATION_TOKEN` is set (32+ characters, `openssl rand -hex 32`); callers send `Authorization: Bearer <token>`.

It never publishes, unpublishes, deletes or renames anything. Body updates return the previous body, and a body more than 40% shorter than the current one is refused unless `allowShrink` is sent. The routes are listed at the top of `src/lib/automation/handler.ts`, which is the same file in every site in the network; `src/lib/automation/site.ts` holds what is specific to this site.
