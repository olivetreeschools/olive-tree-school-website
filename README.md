# Olive Tree Nursery & Primary School — Website & Admin CMS

**Kaspa, Vellore, Tamil Nadu** (In association with Brainy Stars International School)  
Canonical Production Domain: `https://olivetreeschools.org`

Modern, accessible, trilingual school website (English, Tamil, and Urdu with RTL support) and full-page Admin CMS (`/admin`) built with **React 19, TypeScript, Vite, Tailwind CSS v4**, and **Cloudflare Pages Functions + R2**.

---

## Architecture Overview

- **Public Website (`/`):** Single Page Application with trilingual support (English, Tamil, Urdu RTL), light/dark themes, admission & campus visit enquiry modals, notice board, gallery, curriculum, grade roadmap, eligibility checker, and WhatsApp integration.
- **Admin CMS (`/admin`):** Standalone full-page administration portal with:
  - Dedicated login screen & `HttpOnly` HMAC-SHA256 cookie sessions + CSRF protection + login rate limiting.
  - Dashboard overview with real R2 KPIs, charts, audit activity feed, and quick actions.
  - Trilingual content editors (`Homepage`, `Announcements`, `Notice Board`, `Gallery`, `FAQs`, `Curriculum`, `Grades`, `Islamic Education`, `Translations`, `Academic Year & Brochure`, `Contact Information`).
  - **SEO Management:** Canonical domain (`https://olivetreeschools.org`), EN/TA/UR metadata, Google & social sharing previews, Schema.org JSON-LD, `/sitemap.xml`, `/robots.txt`, and Cloudflare Pages HTML metadata injection (`functions/_middleware.ts`).
  - **Isolated Draft Preview:** Preview unpublished changes in Desktop, Tablet, and Mobile viewports across EN/TA/UR without affecting live published content.
  - **Admissions & Campus Visits:** Search, status workflow, follow-up dates, internal notes, bulk status updates, and CSV export.
  - **R2 Media Library:** Multi-file image/PDF uploads with MIME & magic-byte validation, usage tracking, and safe deletion protection.
  - **System Tools:** Activity logs, R2 backups (snapshot, JSON export/import, overwrite protection), revision history, and storage health diagnostics.
- **Storage:** Cloudflare **R2 (`OTS_BUCKET`)** is the permanent source of truth. Optional **KV (`OTS_CACHE`)** acts only as a read-through cache. No traditional database is used.

---

## Project Structure

```text
├── functions/
│   ├── _lib/               # Auth, PBKDF2/HMAC crypto, R2 storage, SEO HTML/sitemap engine, local dev adapter
│   ├── api/                # Cloudflare Pages Functions (/api/auth/*, /api/content/*, /api/media/*, /api/enquiries, /api/backups, /api/audit, /api/health, /api/search, /api/staff)
│   ├── _middleware.ts      # Server-side HTML SEO metadata injection for crawlers
│   ├── sitemap.xml.ts      # Dynamic XML sitemap
│   └── robots.txt.ts       # Dynamic robots.txt
├── scripts/
│   └── hash-admin-password.mjs  # Generates PBKDF2-SHA256 password hashes for .dev.vars / Cloudflare Secrets
├── src/
│   ├── components/         # Public website sections & modals
│   ├── components/admin/   # Admin CMS 2.0 (/admin)
│   ├── context/            # SchoolContext (shared R2 content, auth state, SEO sync)
│   ├── data/               # Default trilingual translations & gallery metadata
│   └── services/           # Frontend API client & typed service wrappers
├── index.html
├── vite.config.ts          # Includes local Cloudflare Pages Functions & SEO dev middleware
└── wrangler.toml           # Cloudflare Pages & R2 binding configuration
```

---

## Local Setup (From a Fresh Clone)

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Generate a local administrator password hash:**
   ```bash
   node scripts/hash-admin-password.mjs "your-strong-admin-password"
   ```

3. **Create `.dev.vars` (excluded from Git via `.gitignore`):**
   Copy `.dev.vars.example` to `.dev.vars` and fill in your generated values:
   ```ini
   ADMIN_USERNAME=admin
   ADMIN_PASSWORD_HASH=pbkdf2_sha256$100000$...
   AUTH_SECRET=replace-with-a-random-64-char-hex-secret
   ```

4. **Start the local development server:**
   ```bash
   npm run dev
   ```
   - Public website: `http://localhost:5173/`
   - Admin CMS: `http://localhost:5173/admin`
   - Local development automatically stores R2 objects in `.wrangler-local-r2/` (also excluded from Git).

---

## Cloudflare Production Configuration

When deploying to **Cloudflare Pages**, configure the following in your Cloudflare Pages project dashboard:

1. **R2 Bucket Binding:** Bind `OTS_BUCKET` (see `wrangler.toml`).
2. **Optional KV Cache Binding:** Bind `OTS_CACHE` if you want 60s read-through caching for public content reads.
3. **Environment Secrets (Encrypted):**
   - `ADMIN_USERNAME`
   - `ADMIN_PASSWORD_HASH` (generated via `node scripts/hash-admin-password.mjs`)
   - `AUTH_SECRET` (random 32+ byte secret)

---

## Verification & Build Scripts

```bash
npm run lint     # ESLint / oxlint checks
npx tsc -b       # TypeScript compilation check
npm run build    # Production Vite build (dist/)
```
