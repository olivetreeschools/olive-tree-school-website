# Olive Tree Nursery & Primary School — Website & Admin CMS

**Kaspa, Vellore, Tamil Nadu** (In association with Brainy Stars International School)  
Canonical Production Domain: `https://olivetreeschools.in`

Trilingual school website (**English**, **Tamil**, and **Urdu RTL**) and single-admin CMS (`/admin`) built with **React 19, TypeScript, Vite, Tailwind CSS v4**, and **Cloudflare Pages + Pages Functions + Workers KV (`OTS_KV`)**.

---

## Architecture Overview

```text
React + Vite SPA ──▶ Cloudflare Pages ──▶ Pages Functions (/api/*) ──▶ Workers KV (OTS_KV)
```

- **Public Website (`/`):** Trilingual SPA (EN/TA/UR RTL), light/dark themes, sticky navigation, campus gallery, notice board, curriculum, grade roadmap, eligibility checker, admission & campus visit enquiry modals (with anti-spam + WhatsApp integration).
- **Admin CMS (`/admin`):** Full-page portal for a **single `admin` account** with:
  - Content editors for all 12 CMS sections (`siteConfig`, `homepage`, `announcements`, `notices`, `gallery`, `faqs`, `curriculum`, `grades`, `islamic`, `contact`, `translations`, `seo`).
  - **Media Library (`media:images/*`, `media:files/*`, `media:metadata/*`):** JPEG/PNG/WebP (2 MB) and PDF (5 MB) uploads with MIME & magic-byte validation, usage tracking, and safe deletion checks.
  - **Admission Enquiries & Campus Visits:** Search, status workflow, follow-ups, CSV export, and permanent deletion.
  - **SEO Management:** Canonical domain (`https://olivetreeschools.in`), EN/TA/UR metadata, Open Graph/Twitter cards, Schema.org JSON-LD, `/sitemap.xml`, `/robots.txt`, and server-side HTML metadata injection (`functions/_middleware.ts`).
  - **Activity Logs:** Append-only KV audit trail (`audit:events:<revTs>_<id>`, 180-day TTL, backward-compatible with legacy `audit:log`), server-side filtering, and pagination.
  - **Backup & Restore (`schemaVersion: 2`):** Manifests (`backups:*`) + separate per-asset binary KV entries (`backups-assets:*`), portable JSON export (up to 24 MB), SHA-256 checksums, partial section restore, media-first recovery, best-effort rollback, and legacy `schemaVersion: 1` import compatibility.

---

## Project Structure

```text
├── functions/
│   ├── _lib/
│   │   ├── auth.ts             # Single-admin session cookies, CSRF validation, KV rate-limit wrappers
│   │   ├── backup.ts           # v2 manifest, SHA-256 checksums, media dependency & collection helpers
│   │   ├── crypto.ts           # PBKDF2-SHA256 password hashing & HMAC-SHA256 session signing
│   │   ├── localDevAdapter.ts  # LocalFileKVNamespace & dev server Pages Functions dispatcher
│   │   ├── rateLimit.ts        # Shared OTS_KV-backed rate limiter (with isolate fallback)
│   │   ├── seo.ts              # Server-side SEO HTML injection & sitemap helpers
│   │   ├── storage.ts          # OTS_KV content versioning, revisions, and append-only audit logs
│   │   └── types.ts            # Shared Env, KV, Session, and CMS types
│   ├── api/
│   │   ├── auth/               # POST /api/auth/login, POST /api/auth/logout, GET /api/auth/session
│   │   ├── content/[section].ts# GET/PUT CMS sections (drafts stripped for unauthenticated requests)
│   │   ├── media/              # GET /api/media/list, POST /api/media/upload, GET/DELETE /api/media/[[path]]
│   │   ├── audit.ts            # GET /api/audit (paginated/filtered activity logs)
│   │   ├── backups.ts          # GET/POST/DELETE /api/backups (v2 snapshots, export, inspect, restore)
│   │   ├── enquiries.ts        # Public POST (honeypot + KV rate limit) & admin GET/PATCH/DELETE
│   │   ├── health.ts           # GET /api/health (KV & auth readiness summary)
│   │   └── search.ts           # GET /api/search (global admin search)
│   ├── _middleware.ts          # Injects dynamic SEO metadata into HTML responses
│   ├── robots.txt.ts           # Dynamic robots.txt
│   └── sitemap.xml.ts          # Dynamic sitemap.xml
├── scripts/
│   └── hash-admin-password.mjs # Generates PBKDF2-SHA256 hashes for ADMIN_PASSWORD_HASH
├── public/                     # Static school images, branding, and brochure assets
├── src/
│   ├── components/             # Public website sections & modals
│   ├── components/admin/       # Single-admin CMS UI (/admin)
│   ├── context/                # SchoolContext (public content sync & admin session state)
│   ├── data/                   # Default trilingual translations & gallery metadata
│   └── services/               # Typed frontend API client
├── vite.config.ts              # Vite config + local Pages Functions dev middleware
└── wrangler.toml               # Cloudflare Pages & OTS_KV bindings (Production & Preview)
```

---

## Single-Admin Authentication & Security

- **One admin role (`admin`):** Authenticated against `ADMIN_USERNAME` (default `admin`) and `ADMIN_PASSWORD_HASH` (PBKDF2-SHA256, 100,000 iterations).
- **Sessions & Cookies:** HMAC-SHA256 (`AUTH_SECRET`) signed cookies (`ots_session`) with 8-hour TTL, `HttpOnly`, `SameSite=Lax`, and `Secure` on HTTPS. Logout revokes the token `jti` in `OTS_KV` (`auth:revoked:<jti>`).
- **CSRF Protection:** All mutating admin endpoints require `X-CSRF-Token` matching both the `ots_csrf` cookie and session payload.
- **Rate Limiting & Anti-Spam:** `OTS_KV`-backed rate limiting (5 attempts / 10 minutes per IP) protects `POST /api/auth/login` and `POST /api/enquiries` (which also enforces honeypot & input validation). *(Note: Workers KV is eventually consistent without atomic increments; see `functions/_lib/rateLimit.ts`.)*

---

## Local Development

1. **Install dependencies:**
   ```powershell
   npm install
   ```
2. **Generate a local admin password hash:**
   ```powershell
   node scripts/hash-admin-password.mjs "your-strong-admin-password"
   ```
3. **Create `.dev.vars` (gitignored):**
   Copy `.dev.vars.example` to `.dev.vars` and set `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, and `AUTH_SECRET` (32+ random chars).
4. **Start local dev server:**
   ```powershell
   npm run dev
   ```
   - Public site: `http://localhost:5173/`
   - Admin CMS: `http://localhost:5173/admin`
   - Local KV data is persisted in `.wrangler-local-kv/` (gitignored).

---

## Cloudflare Pages Environments, Bindings & Secrets

Cloudflare Pages projects with `wrangler.toml` use **Wrangler-managed bindings** per deployed environment (making Dashboard bindings read-only/greyed out in the UI until a branch with updated `wrangler.toml` deploys to that environment).

| Environment | Branch | KV Binding | KV Namespace Name | KV Namespace ID | R2 |
|---|---|---|---|---|---|
| **Production** | `main` | `OTS_KV` | `olive-tree-school-content-prod` | `aaec7735e7e24bf2b95cab120f5bbd2b` | None |
| **Preview** | `cloudflare-kv-preview` | `OTS_KV` | `olive-tree-school-content-preview` | `33be26b6724140998e6abf018e5ceaa7` | None |

**Required Encrypted Secrets (both Production & Preview):**
- `ADMIN_USERNAME`
- `ADMIN_PASSWORD_HASH`
- `AUTH_SECRET`

**Pages Build Settings:**
- Build command: `npm run build`
- Build output directory: `dist`
- Functions directory: `functions`

---

## Verification & Build Commands

```powershell
npx tsx scratch/test-cloudflare-admin-api.ts         # 27 KV, auth, security, audit & v2 backup tests
npm run lint                                         # oxlint static analysis
npm run build                                        # TypeScript check + Vite production build (dist/)
npx --yes wrangler pages functions build functions   # Cloudflare Pages Functions bundle check
```

---

## Security Headers & Rate-Limiting Notes

- **Security Headers (`public/_headers`):** Serves `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `Content-Security-Policy-Report-Only` (allowing Google Fonts and the Google Maps embed).
- **Rate Limiting:** `POST /api/auth/login` and `POST /api/enquiries` use `OTS_KV`-backed rate limiting (`5` attempts / `10` minutes). Workers KV is eventually consistent without atomic `INCR`; for strict edge-level atomic rate limiting, configure Cloudflare WAF Rate Limiting rules in the Dashboard.

---

## Production Backup & Recovery Procedure

1. **Routine CMS + Media Backup (`/admin` → System → Backup & Restore):**
   - Click **Create KV Backup Snapshot** (`v2` manifest + per-asset `backups-assets:*` KV keys) and/or **Export JSON** (`olive-tree-backup-YYYY-MM-DD.json`, up to 24 MB).
   - Store exported JSON files securely outside Git (backups are not committed to the repository).
2. **Full KV Disaster Backup (`wrangler` CLI, read-only):**
   - Use `wrangler kv key list --namespace-id aaec7735e7e24bf2b95cab120f5bbd2b --remote` and `wrangler kv key get` to archive `cms:content:*`, `enquiries:*`, `audit:events:*`, `revisions:*`, and `media:*`.
3. **Recovery Procedure:**
   - **CMS & Media:** Log in to `/admin` → **Backup & Restore** → **Import & Restore JSON** → validate checksums (`Valid`) and restore selected sections (media is restored before CMS references, with best-effort rollback on KV write failure).
   - **Enquiries / Audit:** Restore individual `enquiries:*` or `audit:events:*` keys via `wrangler kv key put` only if needed, without overwriting live `cms:content:*` keys.
