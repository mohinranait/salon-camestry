# Shear Chemistry Salon Suites

Pre-launch and grand-opening website with a full admin panel.

**Stack:** Next.js 16 (App Router) · TypeScript · shadcn/ui · Tailwind CSS 4 · MongoDB · Prisma 8 (`@prisma/orm-mongo`)

## Setup

1. Copy `.env.example` to `.env` and fill in `DATABASE_URL` (MongoDB 8.0+), `AUTH_SECRET`, `SITE_URL` and the first admin account.
2. Install and prepare the database:

   ```bash
   pnpm install
   pnpm db:init      # creates collections, validators and indexes from src/prisma/contract.prisma
   pnpm dev
   ```

3. Sign in at `/admin` (the first admin comes from `ADMIN_EMAIL` / `ADMIN_PASSWORD` — run `pnpm seed` once if the account does not exist yet), open **Cloudinary** and save your cloud name, API key and API secret.
4. Load the sample content and images into Cloudinary with `pnpm seed --reset`.
5. Run it: `pnpm dev`, then open http://localhost:3000 and http://localhost:3000/admin.

`pnpm seed --reset` wipes site content (pages, site settings, milestones, suites, members and the generated sample images) and seeds again. It keeps admin users, the Cloudinary connection, files you uploaded, and leads and bookings; add `--include-inbox` to wipe leads and bookings too.

## Data model

The data contract lives in `src/prisma/contract.prisma`. After editing it:

```bash
pnpm contract:emit   # regenerate contract.json / contract.d.ts
pnpm db:update       # apply to a development database
```

Schema changes need a database user that can run `collMod` (MongoDB Atlas: the *dbAdmin* role, or *Atlas admin*); a *readWrite*-only user can only create collections.

For production, plan and apply migrations with `pnpm prisma migration plan --name <slug>` and `pnpm prisma db migrate`.

## Media library

Files are uploaded to Cloudinary (credentials are managed in Admin → Cloudinary; the API secret is stored encrypted with `AUTH_SECRET`). Images are resized and converted to AVIF/WebP by Cloudinary through a custom `next/image` loader. Each item in the `media` collection keeps the Cloudinary `publicId`, `resourceType` and `url`. Every place that shows an image stores a `{ mediaId, alt }` reference, so one file can be reused with a different alt text in each spot. Replacing a file in the library updates it everywhere.

## Performance

- Public pages read the database through the Next.js data cache (`unstable_cache`, tag `site-content`), so a page view normally makes no database query. Every admin save expires the tag, so changes appear on the next view. Edits made directly in the database (for example `pnpm seed`) appear within an hour, or right away after restarting the server.
- The cache lives on the server. When running several server instances, configure a shared cache handler so they invalidate together.
- Collections are indexed for every list and lookup the site and admin run (see `@@index` in the contract).
- Images are resized and converted to AVIF/WebP by Cloudinary; the first section of each page renders without waiting for JavaScript.

## Launch phases

The dashboard has a one-click **Switch to Phase 2** button. Phase 2 unhides “Find a Beauty Pro” and “Book a Tour”, opens the booking calendar and changes every site-wide CTA to “Book a Tour”. Pages, sections, menu links and the announcement bar can each be limited to one phase.

## Email

Outgoing email is sent with Nodemailer through the SMTP server saved in **Admin → Email** (provider presets, test connection, test email; the password is stored encrypted with `AUTH_SECRET`). The `SMTP_*` environment variables are used only when nothing is saved there. Without either, leads and bookings are still saved and emails are skipped.

Emails: Founding Member welcome, new-lead alert, tour request received, new-tour alert, tour confirmed and tour cancelled (sent when an admin changes a booking's status). They are sent after the response, so a slow mail server never delays the visitor. Wording is edited in Admin → Settings → Emails.
