# Orvi Fashion: storefront

Premium footwear storefront for **Orvi Fashion, Nishter Road, Multan**. It is built from the brand kit in
`public/design/` and uses Next.js 16 (App Router, Cache Components), Tailwind CSS v4, shadcn/ui (Radix), Motion,
Zustand, React Hook Form and Zod.

## Run it

```bash
npm install
npm run dev            # http://localhost:3000
npm run build && npm start
npm run lint           # ESLint
npm run typecheck      # tsc (run `npx next typegen` first on a fresh clone)
npm run format         # Prettier + Tailwind class sorting
npm run placeholders   # regenerate placeholder product art from src/db/seed-data.ts
```

Set `NEXT_PUBLIC_SITE_URL` in production. It is used for canonical URLs, Open Graph, `sitemap.xml` and JSON-LD.

## Database (Neon Postgres + Drizzle)

### 1. Create the Neon database

1. Sign in at [console.neon.tech](https://console.neon.tech) and create a project (pick the region closest to your
   Vercel region, e.g. `us-east-1`).
2. Open **Connect**. Copy the **pooled** connection string (host contains `-pooler`) and the **direct** one (toggle
   "Connection pooling" off).

### 2. Set environment variables

```bash
cp .env.example .env.local
```

Fill in `.env.local`. Every key is described in [.env.example](.env.example).

| Key                            | What it is                                                                     |
| ------------------------------ | ------------------------------------------------------------------------------ |
| `DATABASE_URL`                 | Pooled Neon URL, used by the app                                               |
| `DATABASE_URL_UNPOOLED`        | Direct Neon URL, used for migrations and the seed                              |
| `BETTER_AUTH_SECRET`           | Random 32+ byte secret: `openssl rand -base64 32`                              |
| `BETTER_AUTH_URL`              | The site's origin (`http://localhost:3000` locally, your domain in production) |
| `SEED_ADMIN_*`                 | Email, password and name of the first admin, created by the seed               |
| `BLOB_READ_WRITE_TOKEN`        | Vercel Blob token (product images, bank-transfer receipts)                     |
| `RESEND_API_KEY`, `EMAIL_FROM` | Resend key and a sender on a domain you have verified in Resend                |

### 3. Migrate and seed

```bash
npm run db:migrate     # apply src/db/migrations to the database
npm run db:seed        # admin user, store settings, 6 categories, 16 products with variants + stock, demo coupons
npm run db:studio      # browse the data (Drizzle Studio)
```

After changing `src/db/schema.ts`:

```bash
npm run db:generate -- --name short_description   # writes a new SQL migration; review it, then
npm run db:migrate
```

The seed is idempotent: run it again at any time. It updates products and categories by slug and never overwrites
variant stock or an existing admin's password.

**Before launch:** deactivate the demo coupons `ORVI10` and `WELCOME15`, and replace the placeholder phone, WhatsApp,
email and hours in Admin → Settings.

### Conventions

- **Money is stored in paisa** (integers): Rs 4,999 is `499900`. Format only at the edge with `formatPrice`.
- Order numbers come from the `order_number_seq` sequence: `ORV-10001`, `ORV-10002`, and so on.
- `orders.stock_deducted` records whether an order's quantities are currently taken out of stock. Stock is deducted on
  confirm and restored on cancel or return, inside one transaction, and every move is written to `inventory_logs`.
- Customers (CRM) are keyed by normalised phone (`+92XXXXXXXXXX`), so guest orders from the same number group together.

## Auth and roles (Better Auth)

Email + password accounts, with sessions stored in Postgres (`sessions` table). Every user has a `role`:

| Role       | Can                                                               |
| ---------- | ----------------------------------------------------------------- |
| `customer` | Shop, `/account`                                                  |
| `staff`    | Everything above, plus `/admin` (orders, products, customers, …)  |
| `admin`    | Everything, including **Staff** (`/admin/staff`) and **Settings** |

- **First admin:** created by `npm run db:seed` from `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`. Sign in at `/login`.
- **Adding staff:** Admin → Staff → _Invite member_. An existing account is promoted at once (and signed out so the
  new role applies). Otherwise you get a one-time link, valid for 7 days, to share with them. Only a hash of the token
  is stored.
- **Removing staff / changing roles:** on the same page. You can't change your own role, and the last admin can't be
  demoted.

**How `/admin` is protected (defence in depth)**

1. `src/proxy.ts` (Next 16's replacement for `middleware.ts`): no session cookie → `/login?next=…`. It reads the role
   from Better Auth's signed cookie cache (no database call), so customers go back to the shop and staff can't open
   admin-only pages.
2. The admin layout (`src/app/(admin)/admin/layout.tsx`) re-checks the session and role **against the database**.
3. Every admin query (`src/server/queries`) and every Server Action (`src/server/actions`, through `action()` in
   `src/server/safe-action.ts`) checks the role again and validates its input with Zod.

Roles can't be set from the browser (`input: false`). Login is rate-limited to 5 attempts per minute per IP, and
sign-up to 5 per 10 minutes; the counters live in the `rate_limits` table.

### How this project was set up (for reference)

```bash
npx create-next-app@latest orvi-fashion        # TypeScript, Tailwind, App Router
npx shadcn@latest init -b radix -t next -p nova
npx shadcn@latest add button card sheet dialog tabs badge input select carousel accordion sonner \
  navigation-menu label textarea checkbox slider radio-group separator skeleton tooltip
npm i motion zustand react-hook-form zod @hookform/resolvers
npm i -D prettier prettier-plugin-tailwindcss
npm i drizzle-orm @neondatabase/serverless better-auth server-only
npm i -D drizzle-kit tsx
npx shadcn@latest add sidebar dropdown-menu avatar table breadcrumb
```

## Structure

```
src/
  app/
    (shop)/                storefront: / shop product/[slug] cart checkout wishlist about contact,
                           login register account invite/[token]
    (admin)/admin/         admin CRM (own layout: collapsible sidebar + top bar): dashboard, staff
    api/auth/[...all]/     Better Auth endpoints
    layout.tsx             root: fonts, metadata, providers, toaster
    not-found.tsx, sitemap.ts, robots.ts, icon.svg, globals.css (theme)
  proxy.ts                 first auth check for /admin and /account
  db/                      schema.ts, index.ts (Neon client), seed.ts, seed-data.ts, migrations/
  server/
    actions/               Server Actions (all wrapped in action(): role check + Zod)
    queries/               server-only reads
    safe-action.ts         the action() wrapper and ActionResult type
  lib/
    auth/                  index.ts (Better Auth config), session.ts (DAL), client.ts, roles.ts
    site.ts, store.ts, format.ts, phone.ts, shop-filters.ts, fly-to-cart.ts
  components/
    ui/                    shadcn components (generated)
    admin/                 sidebar, top bar, page heading, staff management
    auth/                  auth shell, login/register/invite forms, sign-out button
    layout/ sections/ product/ shop/ effects/ brand/
  data/products.ts         mock catalogue (replaced by the database in step 3)
  hooks/                   useHydrated, usePointerFine, usePrefersReducedMotion, useIsMobile
scripts/                   placeholder art generator
```

## Design system

All colours come from the brand sheet and are defined once in `src/app/globals.css`:

| Token        | Hex       | Use                                         |
| ------------ | --------- | ------------------------------------------- |
| Navy         | `#1C2635` | primary, navbar, hero, buttons (light mode) |
| Midnight     | `#121A26` | footer, dark-mode background                |
| Gold         | `#C8A45D` | accents, CTAs on navy                       |
| Deep Gold    | `#7A5C24` | gold text on light backgrounds (AA)         |
| Ivory        | `#FAF7F1` | background                                  |
| Sand         | `#EFE8DC` | cards, tiles                                |
| Slate        | `#5B6472` | muted text                                  |
| Red (Ribbon) | `#A3262A` | sale only                                   |

They map to shadcn's semantic variables (`--background`, `--primary`, `--accent`, …), with a dark mode
(midnight canvas, navy cards, gold primary). Fonts load through `next/font/google`: **Cinzel** (logo, headlines),
**Cormorant Garamond italic** (sub-headings), **Montserrat** (body, buttons).

The depth effects use only CSS 3D transforms and Motion, with no WebGL. Only `transform` and `opacity` are
animated. Tilt and parallax turn off under `prefers-reduced-motion`, and touch devices get a gentle auto-float
in place of cursor tilt.

## Replace before launch

| What                 | Where                                                                                                                                                                                           |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Product photos       | `public/images/products/*.svg` are generated placeholders. Add real photos and update `images` in `src/db/seed-data.ts`. Transparent or soft-background shots, 4:5 or square, at least 1200 px. |
| Catalogue            | `src/db/seed-data.ts`: names, prices (PKR), sizes, colours are mock data                                                                                                                        |
| Phone, email, hours  | `src/lib/site.ts` (marked `PLACEHOLDER`)                                                                                                                                                        |
| Sale discount        | `src/lib/site.ts` → `saleDiscountPercent` (banner reads "The Sale Edit" until it is set)                                                                                                        |
| Customer reviews     | `src/components/sections/reviews.tsx`: clearly labelled sample content                                                                                                                          |
| Instagram grid       | `src/components/sections/gallery.tsx`: swap for real posts or a feed integration                                                                                                                |
| Map                  | `src/app/(shop)/contact/page.tsx`: replace the placeholder with a Google Maps embed                                                                                                             |
| About copy           | `src/app/(shop)/about/page.tsx`                                                                                                                                                                 |
| Newsletter & contact | UI only. Connect `src/components/sections/newsletter.tsx` and `src/components/shop/contact-form.tsx` to your email provider or a Server Action                                                  |
| Checkout & payments  | UI only, with real validation and no payment. Integrate a gateway (e.g. JazzCash, Easypaisa, Stripe) server-side                                                                                |
| Promo codes          | `src/lib/store.ts` → `PROMO_CODES` (demo: `ORVI10`, `WELCOME15`)                                                                                                                                |

## Notes

- The logo is inlined as SVG (`src/components/brand/logo.tsx`) from `public/logo/*.svg` so the wordmark renders in
  Cinzel. The original files draw it as `<text>`, and an SVG loaded through `<img>` cannot use web fonts.
- The cart and wishlist persist to `localStorage`, in the browser only.
- Shop filters live in the URL (`/shop?gender=women&category=heels&size=38&sort=price-asc`), so filtered views
  can be linked and shared.
