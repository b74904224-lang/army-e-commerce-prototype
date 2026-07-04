# ARMYTAK API (OVHcloud backend)

External REST API that powers the ARMYTAK storefront: product catalog, order
intake (full checkout + quick "buy now"), and JWT authentication. Built with
Express + TypeScript, validated with Zod, secured with Helmet / CORS allow-list
/ rate limiting, and sends order notifications via Nodemailer.

## Endpoints

| Method | Path                 | Description                                  | Auth |
| ------ | -------------------- | -------------------------------------------- | ---- |
| GET    | `/health`            | Health check                                 | No   |
| GET    | `/api/products`      | Full product catalog (`Product[]`)           | No   |
| GET    | `/api/products/:id`  | Single product                               | No   |
| POST   | `/api/orders`        | Create an order (checkout or quick order)    | No   |
| POST   | `/api/auth/register` | Create account, returns `{ token, user }`    | No   |
| POST   | `/api/auth/login`    | Authenticate, returns `{ token, user }`      | No   |

Request/response shapes intentionally mirror the frontend contracts in
`lib/api.ts`. No card data is ever accepted — payment methods are limited to
`cod`, `bank_transfer`, and `manager_confirmation`.

## Local development

```bash
cd server
cp .env.example .env          # fill in JWT_SECRET (and SMTP if you want emails)
npm install
npm run dev                   # http://localhost:4000
```

With SMTP unset, order notifications are printed to the console instead of
being emailed.

## Build & run (production)

```bash
npm install
npm run build
npm start
```

## Docker

```bash
cd server
cp .env.example .env          # set production values
docker compose up -d --build
```

The container binds to `127.0.0.1:4000`; put Nginx in front for TLS.

## Nginx + TLS on OVHcloud

1. Copy `nginx/army-api.conf` to `/etc/nginx/sites-available/` and symlink it
   into `sites-enabled/` (adjust `server_name`).
2. `sudo certbot --nginx -d api.armytak.com` to provision Let's Encrypt TLS.
3. `sudo nginx -t && sudo systemctl reload nginx`.

## Environment variables

See `.env.example`. Key ones:

- `JWT_SECRET` — **required in production** (>= 32 chars). Generate with
  `openssl rand -base64 48`.
- `CORS_ORIGINS` — comma-separated list of allowed frontend origins
  (your Vercel URLs).
- `SMTP_*` / `ORDER_NOTIFICATION_*` — order email delivery.

## Connecting the frontend

On the Vercel project, set:

```
NEXT_PUBLIC_API_URL=https://api.armytak.com
```

The storefront then sends auth, orders, and product requests to this server.

## Product media: seeding vs. repairing (IMPORTANT)

Product photos and text are **hand-curated** in `src/data/products.ts` and, in
production, may be further edited through the admin panel. To avoid ever wiping
those edits again:

- **`pnpm prisma:seed` does NOT overwrite existing products.** If a product with
  the same `slug` already exists, seed **skips** it (`Product already exists,
  skipping: <slug>`) and only **creates** products that are missing. It never
  changes title, description, mainImage, images, variantImages, variantOptions,
  specs, price, or category on existing rows.
- **Do not run seed to fix broken product photos.** Seeding can only create
  missing products; it will not repair a product that already exists.

To repair product media/text that was previously broken in the database, use the
dedicated repair script, which pushes the canonical values from
`src/data/products.ts` back into matching rows **by slug only**:

```bash
cd server

# 1) Dry-run (default) — prints exactly what WOULD change, writes nothing.
#    Prints full old/new image arrays so you can confirm which stray photos
#    are removed:
pnpm repair:product-media

# 2) Apply the changes for real:
pnpm repair:product-media -- --apply

# 3) Repair only specific products (safe, targeted):
pnpm repair:product-media -- --only=field-mattress,seat-standard --apply
```

> Run this against the **production** database (set `DATABASE_URL` in the
> server's environment). Galleries that look wrong on the live site but correct
> in code mean the DB still holds stale rows — this script fixes exactly that.

Before touching the DB, the script runs a **read-only preflight** over the file
catalog (no database needed). It fails fast if any canonical image is missing on
disk, or if the field mattress / field seats reference a photo from another
product's folder — the exact class of bug that causes mixed galleries.

The repair script is intentionally minimal and **non-destructive**. It only ever
writes:

- `variantImages` — **only** when the canonical value is non-empty and differs.
  It **never** replaces a non-empty DB value with `{}`, and it never overwrites
  a value that contains admin-uploaded images. When canonical is empty but the
  DB value is non-empty it prints
  `SKIP variantImages: existing DB value is non-empty and canonical is empty`
  and leaves the row untouched.
- `images` — only when the canonical gallery is non-empty and the DB gallery has
  no admin uploads.
- `mainImage` — only when the canonical value is non-empty and the DB value is
  not an admin upload.
- `titleUa` / `titleRu` / `titleEn` — **only** when the DB value is byte-corrupted
  (contains the `�` U+FFFD replacement character). A clean, admin-edited title is
  never overwritten.

Admin-uploaded images (`https://api.armytak.com/uploads/products/...`) are always
preserved. It never touches `descriptionUa/Ru/En`, `specs`, `variantOptions`,
prices, `priceMode`, categories, subcategory, `isActive`/sort order, SEO meta,
orders, users, pages, or settings, and it never creates or deletes products.

**Safety abort:** all changes are planned first; if any would empty out
`variantImages`, leave a `/images/products/*` placeholder, pull a photo from
another product's folder, or point at a missing local file, the whole run aborts
with a non-zero exit and writes nothing (no partial updates).

The planner logic is covered by tests (no DB needed):

```bash
cd server && pnpm test:repair
```

## Production notes / next steps

The user and order stores are in-memory reference implementations
(`src/store/*.ts`). For real persistence, replace their function bodies with a
database (e.g. PostgreSQL on OVHcloud) — the route handlers do not need to
change.
