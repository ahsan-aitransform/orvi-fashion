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

## Database (E-Footwear POS + Drizzle)

The website shares the **E-Footwear** POS database (PostgreSQL, database `E-Footwear`). Products, sizes, prices,
stock, categories and photos are managed in E-Footwear; the website reads them and keeps its own data (accounts,
orders, customers, carts, coupons…) in its own `web` schema. Nothing in E-Footwear's schemas is changed by the
website.

| Data                                              | Where                                       | Website access                   |
| ------------------------------------------------- | ------------------------------------------- | -------------------------------- |
| Products, sizes, prices, categories, photos       | E-Footwear (`catalog.*`, `master.*`)        | read, through views in `web`     |
| Stock (all active stores)                         | E-Footwear (`inv.stock_balances`)           | read, through `web.variant_store_stock` / `web.product_variants` |
| Holds and sales for online orders                 | E-Footwear (`integ.stock_reservations`, sales invoices) | only through `web.reserve_order` / `release_order` / `post_order_sale` |
| Website accounts, orders, customers, carts, coupons | `web.*` tables (Drizzle migrations)        | read/write                       |

**Security.** E-Footwear holds several companies. The website belongs to one (`POS_COMPANY_ID`) and sells the stock
of all its active stores; `POS_STORE_CODE` (default `MAIN`) is the main store, used first when holding stock. `npm run pos:setup` writes both into the database functions
`web.company_id()` / `web.store_id()`, and every catalogue view is filtered by them. The website connects as its own
login `orvi_web`, which has **no rights on any E-Footwear schema**: only `SELECT` on the views and read/write on the
`web` tables. Even a compromised website cannot read or change another company's data. Another company's website is
the same code deployed with its own `POS_COMPANY_ID`; every `web` table has a `company_id` for a shared setup later.

**Online stock** = per store, on-hand minus pairs held for online orders. A size can be ordered up to the
quantity a single store has (each order line ships from one store); the shop shows store pills ("Main Store",
"Lahore Store") for where a product, or the chosen size, is in stock. **Price** = each size's E-Footwear sale price (the product shows the cheapest).
**Best seller** = the 8 products with the most units sold in E-Footwear; **New** = added in the last 30 days.
Catalogue pages are cached for about a minute, so E-Footwear changes appear within a minute.

### 1. Environment

```bash
cp .env.example .env.local
```

| Key                                                              | What it is                                                                       |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `DATABASE_URL`                                                   | The website's login: `postgresql://orvi_web:<WEB_DB_PASSWORD>@host:5432/E-Footwear` |
| `WEB_DB_PASSWORD`                                                | Password `pos:setup` sets for `orvi_web` (random, 16+ characters)                |
| `POS_ADMIN_DATABASE_URL`                                         | Owner login (postgres), only for `pos:setup` and `db:migrate`                    |
| `POS_COMPANY_ID`                                                 | `platform.companies.id` of the company this website sells for                    |
| `POS_STORE_CODE`                                                 | Main store, filled from first (`MAIN`)                                           |
| `POS_ONLINE_PAYMENT_ACCOUNT`                                     | E-Footwear account code that receives online COD money (default `1020`, Bank)    |
| `POS_FILE_ROOT`                                                  | E-Footwear's storage folder (photos are files there), read-only                  |
| `BETTER_AUTH_SECRET`                                             | Random 32+ byte secret: `openssl rand -base64 32`                                |
| `BETTER_AUTH_URL`                                                | The site's origin (`http://localhost:3000` locally, your domain in production)   |
| `SEED_ADMIN_*`                                                   | Email, password and name of the first admin, created by the seed                 |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | SMTP mailbox for Nodemailer (e.g. Gmail + App Password)                          |

### 2. Set up, migrate, seed

```bash
npm run pos:setup      # owner login: creates orvi_web, the web schema and the catalogue views (src/db/pos/setup.sql)
npm run db:migrate     # owner login: the website's own tables in web (src/db/migrations)
npm run db:seed        # website login: admin user, store settings, demo coupons
```

Re-run `npm run pos:setup` after changing `src/db/pos/setup.sql`, after E-Footwear migrations that change the
catalogue tables, or to point the website at another company or store. After changing `src/db/tables.ts`:

```bash
npm run db:generate -- --name short_description   # writes a new SQL migration (web schema only); review it, then
npm run db:migrate
```

`src/db/catalog.ts` declares the views for queries only; drizzle-kit never creates or changes them. The old Neon
migrations are kept in `src/db/migrations-neon/` for reference.

**On the server (VM):** after setup, remove `POS_ADMIN_DATABASE_URL` from the website's environment, use a strong
`postgres` password, and make sure PostgreSQL's port is not reachable from the internet.

**Before launch:** deactivate the demo coupons `ORVI10` and `WELCOME15`, and replace the placeholder phone, WhatsApp,
email and hours in Admin → Settings.

### Conventions

- **Money is stored in paisa** (integers): Rs 4,999 is `499900`. Format only at the edge with `formatPrice`.
- Order numbers come from the `order_number_seq` sequence: `ORV-10001`, `ORV-10002`, and so on.
- Stock is E-Footwear's: confirming an order holds the pairs there, cancelling releases them, delivery posts the sale.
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
npm i drizzle-orm pg better-auth server-only
npm i -D drizzle-kit tsx
npx shadcn@latest add sidebar dropdown-menu avatar table breadcrumb
```

## Storefront and checkout

- **Reads** are Server Components calling `src/server/queries/*`. Catalogue queries use `"use cache"` with the
  `catalog` / `settings` tags (1 h). Filters, search, sort and pagination run in SQL (12 per page).
- **Cart and wishlist** live in `localStorage` for guests. Signed in, they are also saved to `carts` / `wishlist_items`:
  the guest items are merged on login (`components/account-sync.tsx`) and every change is written through.
- **Prices are never trusted from the browser.** `src/server/pricing.ts` prices the cart (current prices, stock,
  coupon rules, delivery fee from `store_settings`). The cart and checkout summaries show that server quote.
- **Placing an order** (`placeOrder` in `src/server/actions/checkout.ts`) runs in one transaction:
  1. re-price and re-check every line, and lock the coupon row so usage limits can't be overshot;
  2. upsert the CRM customer by phone;
  3. insert the order, its items (a snapshot) and the first status row (`pending`);
  4. clear the saved cart, and save the address if asked.

  If the total changed since the customer saw it, they are asked to review it again. Rate limits: 10 orders per IP
  and 5 per phone every 10 minutes. Stock is **not** deducted at this point; that happens when staff confirm the order
  (step 4).

- **Thank-you page** `/checkout/success?order=ORV-…&t=…`. The `t` token is an HMAC of the order number (see
  `src/server/order-token.ts`), so a guest can open their own order without an account; anyone without the token
  sees "Order not found". The same link is in the confirmation email.
- **Payments:**
  - Cash on delivery.
  - Bank transfer: the bank details come from `store_settings`; the customer uploads a receipt screenshot (private
    Vercel Blob, 5 MB max) and the order's payment status becomes "Receipt under review".
  - JazzCash and Easypaisa show as "Coming soon".
- **Email:** confirmations are sent with Nodemailer over SMTP after the response (`after()`). Without the SMTP settings they are
  skipped and logged, so local checkout works.
- **Account:** `/account` lists orders placed while signed in, `/account/orders/ORV-…` shows the items, totals and
  status timeline, and `/account/addresses` manages saved addresses (the default one fills in checkout).
  Guest orders are not attached to an account automatically, because phone numbers aren't verified.

## Orders admin (`/admin/orders`)

- **List:** status tabs ("To do" = not yet delivered, cancelled or returned), search by order number, name, phone,
  city or tracking number, and pagination.
- **Order page:** items, totals ("collect on delivery"), the customer's details with Call and WhatsApp buttons,
  the full history (who changed what, and when), and internal notes.
- **Status changes** (`updateOrderStatus` in `src/server/actions/orders.ts`, one transaction with the order row
  locked):
  - Confirming (or any later step) **holds** the pairs in E-Footwear (`integ.stock_reservations`): each line from
    the main store if it has enough, else the store with the most. Fails with a clear message if no single store has
    enough. The order page shows "Held at <store>" per item.
  - Cancel / return before delivery **releases** the hold.
  - **Delivered posts the sale in E-Footwear** (`sales.post_sale_invoice`, one invoice per store, as user
    `online-store`, paid into `POS_ONLINE_PAYMENT_ACCOUNT`, description "Online order ORV-…"). This moves the stock,
    ledger and accounts there; the invoice numbers show on the order page. Posting is idempotent.
  - Returns after delivery must be recorded in E-Footwear (the website only notes it in the history).
  - **Mark as dispatched** (shipped) needs a courier and tracking number, and emails the customer both.
  - Cancelling can email the customer too.
  - Delivered marks the COD payment as paid and adds the order to the customer's lifetime spend.
  - Steps can be skipped (e.g. confirm straight to dispatched). Cancelled and returned orders are final.
- Tracking can be corrected after dispatch, and the email sent again.
- Emails need the SMTP settings. Until they are set, the admin is told that no email was sent.

## Ask AI (`/admin/ai`, admins only)

Staff ask questions in plain words ("best sellers this month", "compare these two products", "low stock by store"). The model reads the data itself and answers; nothing is hardcoded per question.

How it works (`src/server/ai/`):

1. The question goes to the model (Groq by default; any OpenAI-compatible API) with three tools:
   - `list_tables`: the tables it may use and the business rules (read live from the database)
   - `describe_table`: columns, meanings, links to other tables, 3 sample rows
   - `run_sql`: one read-only `SELECT`; database errors go back so the model can fix its query
2. Our server runs every tool; the model never connects to the database.
3. The answer streams in, with "How I got this" (each query and its first rows) underneath.

Safety:

- Its own login `orvi_ai` (`src/db/pos/ai.sql`): read-only, 5 s per query, can only read the views in schema `ai`. No access to `web.*`, users, passwords, sessions or any E-Footwear schema.
- The `ai` views leave out phones, emails, addresses and staff notes. Money is in rupees, times in Pakistan time.
- `sql-guard.ts`: one SELECT only, system tables and settings functions blocked, wrapped with a 500-row limit. The model sees at most 50 rows.
- `mask.ts`: phone numbers, emails and CNICs are masked in everything sent to the AI and in answers.
- Admins only, 30 questions per hour each, every question logged in `web.ai_queries` (who, SQL, row counts, answer).

Table descriptions and rules are `COMMENT`s in `src/db/pos/ai.sql`: when a website table changes, update the view and its comments there and run `npm run pos:setup`.

Setup: set `AI_DB_PASSWORD`, `AI_DATABASE_URL`, `AI_API_KEY` (and optionally `AI_BASE_URL`, `AI_MODEL`) in `.env.local`, run `npm run pos:setup`, restart. Data sent to the AI provider: product names, sales figures and customer names (no contact details).

## Dashboard (`/admin`)

Last 7 / 30 / 90 days:
- **Needs attention:** orders to confirm, orders to dispatch, reviews to check.
- **Totals:**
  - sales = delivered orders (money collected);
  - orders placed, and the share cancelled or returned;
  - average order;
  - COD to collect (parcels with couriers now).
- **Orders placed per day:** a chart with hover values, plus a "Show as table" view.
- **Other panels:** orders by status, best sellers online, low-stock sizes (all stores), latest orders.

## Coupons (`/admin/coupons`)

- Percent (with an optional cap) or fixed rupees off.
- Optional minimum order, start/end dates (Pakistan days) and total uses.
- The list shows status (Live, Scheduled, Expired, Used up, Off), uses and the discount given.
- A used coupon can't be deleted; switch it off instead, so order history keeps its code.
- The seed's demo coupons (ORVI10, WELCOME15) should be switched off before launch.

## Reviews

- Anyone can review a product on its page (most orders are guest COD orders). A signed-in customer gets one
  review per product.
- Limited to 5 reviews per hour per IP.
- A review appears only after staff publish it in `/admin/reviews`, where staff can also hide or delete it.
- "Verified buyer" = a signed-in customer whose order with that product was delivered.
- Product ratings and the "Top rated" sort come from published reviews.
- The home page shows the latest 4–5 star reviews and is hidden until there are some, so no sample
  testimonials appear.

## Settings (`/admin/settings`, admins only)

- Delivery fee and the free-delivery amount, used by checkout straight away.
- Store address, phone, WhatsApp, email and opening hours, shown in the footer, on the contact page and on the
  track page. Empty fields fall back to `src/lib/site.ts`.

## CSV export

- **Orders** (Orders page → Export CSV): date range and status. One row per order: customer, items, totals,
  coupon, courier, E-Footwear invoices and stores.
- **Customers** (Customers page → Export CSV): orders, delivered/cancelled/returned, delivered value, tags.
- Staff only (`/api/admin/export/*`). Cells that look like formulas are made safe for Excel.

## Customers (`/admin/customers`)

One customer per phone number (guest orders from the same number group together).

- **List:** search by name, phone, email, city or tag. Tabs: All, Repeat (2+ orders), Watch (COD risk), Have an
  account. Sort by last order, most spent, most orders or name.
- **Customer page:** stats (orders, delivered, cancelled/returned, delivered value, average order), every order,
  addresses (saved ones for account holders, else the ones used on orders), Call / WhatsApp / Email.
- **Tags:** VIP, Repeat, Wholesale, Fake orders, Blocked, or any short tag of your own (max 8).
- **Notes:** a dated list showing who wrote each note. The author or an admin can delete a note.
- **COD risk** (`customerRisk` in `src/lib/customers.ts`), shown on the customer page and at the top of their open
  orders:
  - **red:** tagged "Fake orders" or "Blocked", 2+ returned (refused) orders, or more failed than delivered orders;
  - **amber:** 1 returned or 2+ cancelled.
  Nothing is blocked automatically; staff call before dispatch.

## Products admin (`/admin/products`)

> **Products are managed in E-Footwear** (`PRODUCTS_MANAGED_IN_POS` in `src/lib/catalog-source.ts`). The list shows
> E-Footwear's products with their article code, stock (all stores) and price, and searches by name, brand, article
> code or barcode. Adding, editing, hiding, deleting, photo upload and CSV import are switched off (the pages redirect
> to the list and the actions refuse); the code below is kept in case the website manages its own catalogue again.
>
> **Stock** (`/admin/products/<id>`, open a product from the list): read-only, per size and per store. It shows what
> can be sold online, what is on the shelf and what is held, which open orders hold pairs, and Low / Sold out per size.
> The list's "Low stock" and "Out of stock" filters use the total across all stores. Stock is changed only in E-Footwear.

- **List:** server-side search (name, brand, SKU), category and status filters (live, hidden, low stock, out of
  stock), sorting and pagination (TanStack Table; the state lives in the URL). You can show, hide or delete products
  one at a time or in bulk.
- **Add / edit:** details, price and "was" price in rupees, visibility, photos, and the size × colour grid with stock.
  "Add sizes" creates a whole run at once (e.g. `36-41` in Black, 10 each). SKUs are generated when left empty. Every
  stock change is written to `inventory_logs`.
- **Delete** removes the product with its photos, sizes and stock history, and takes it out of customers' bags and
  wishlists. Past orders keep their own copy of the item. To take a product off sale temporarily, hide it instead.
- **Photos:** uploads are stored in the database (`media` table, as bytes). Each upload is checked to be a real
  image, auto-rotated, resized to at most 1600 px and saved as WebP (usually 50–300 KB), then served at
  `/media/<id>` with long-lived caching. Photos removed from a product, or belonging to a deleted product, are
  deleted too. You can also paste a path such as `/images/products/x.jpg`, or a link on a host listed in
  `NEXT_PUBLIC_IMAGE_HOSTS`.
- **CSV import** (`/admin/products/import`):
  1. Download the template (`/api/admin/products/template`, staff only).
  2. Fill in one row per size + colour; rows with the same `handle` are one product.
  3. Upload it. The file is checked first and every problem is listed with its row number. Nothing is saved until
     you confirm, and the whole import then runs in one transaction.

  Re-importing updates existing products (matched by handle) and sets stock to the values in the file. Category
  names that don't exist yet are created.

- Storefront caches are refreshed right after every change (`updateTag`).
- The seed no longer adds the 16 demo products. Set `SEED_DEMO_PRODUCTS=true` if you want them back for testing.

## Structure

```
src/
  app/
    (shop)/                storefront: / shop product/[slug] cart checkout wishlist about contact,
                           checkout/success login register account (orders, addresses) invite/[token]
    (admin)/admin/         admin CRM (own layout: collapsible sidebar + top bar): dashboard, staff
    api/auth/[...all]/     Better Auth endpoints
    api/search, api/products  small JSON reads for the search dialog and the wishlist
    layout.tsx             root: fonts, metadata, providers, toaster
    not-found.tsx, sitemap.ts, robots.ts, icon.svg, globals.css (theme)
  proxy.ts                 first auth check for /admin and /account
  db/                      tables.ts (web tables), catalog.ts (E-Footwear views), schema.ts, index.ts (pg client), pos/setup.sql, seed.ts, migrations/
  server/
    actions/               Server Actions (all wrapped in action(): role check + Zod)
    queries/               server-only reads (catalog, orders, addresses, staff, dashboard)
    pricing.ts             server-side cart pricing (the only source of totals)
    order-token.ts, rate-limit.ts
    safe-action.ts         the action() wrapper and ActionResult type
  lib/
    auth/                  index.ts (Better Auth config), session.ts (DAL), client.ts, roles.ts
    email/                 Nodemailer (SMTP) sender + order emails
    validation/            Zod schemas shared by forms and actions
    orders.ts              status / payment labels, provinces
    site.ts, store.ts, format.ts, phone.ts, shop-filters.ts, fly-to-cart.ts
  components/
    ui/                    shadcn components (generated)
    admin/                 sidebar, top bar, page heading, staff management
    auth/                  auth shell, login/register/invite forms, sign-out button
    orders/                order details, status timeline, bank transfer panel
    account/               order history, address book
    layout/ sections/ product/ shop/ effects/ brand/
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
| Bank details         | `store_settings` (bank name, account title, number, IBAN): editable in admin settings in step 6, or set them in the DB now                                                                      |
| Email                | Set the `SMTP_*` settings and `EMAIL_FROM` (confirmation and dispatch emails)                                                                                                                   |
| JazzCash / Easypaisa | Shown as "Coming soon" at checkout; integrate the gateway server-side                                                                                                                           |
| Promo codes          | `coupons` table (demo: `ORVI10`, `WELCOME15`; managed in admin in step 6)                                                                                                                       |

## Notes

- The logo is inlined as SVG (`src/components/brand/logo.tsx`) from `public/logo/*.svg` so the wordmark renders in
  Cinzel. The original files draw it as `<text>`, and an SVG loaded through `<img>` cannot use web fonts.
- Guests' cart and wishlist persist to `localStorage`; signed-in users' are also saved in the database.
- Shop filters live in the URL (`/shop?gender=women&category=heels&size=38&sort=price-asc`), so filtered views
  can be linked and shared.
