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
npm run placeholders   # regenerate placeholder product art from data/products.ts
```

Set `NEXT_PUBLIC_SITE_URL` in production. It is used for canonical URLs, Open Graph, `sitemap.xml` and JSON-LD.

### How this project was set up (for reference)

```bash
npx create-next-app@latest orvi-fashion        # TypeScript, Tailwind, App Router
npx shadcn@latest init -b radix -t next -p nova
npx shadcn@latest add button card sheet dialog tabs badge input select carousel accordion sonner \
  navigation-menu label textarea checkbox slider radio-group separator skeleton tooltip
npm i motion zustand react-hook-form zod @hookform/resolvers
npm i -D prettier prettier-plugin-tailwindcss
```

## Structure

```
app/                     routes: / shop product/[slug] cart checkout wishlist about contact, not-found,
                         sitemap.ts, robots.ts, icon.svg (favicon = orvi-icon.svg), globals.css (theme)
components/ui/           shadcn components (generated)
components/layout/       navbar, footer, cart drawer, search dialog, theme toggle, page header
components/sections/     home page sections (hero, categories, banners, showcase, featured, why, reviews, gallery, newsletter)
components/product/      product card, gallery, detail/purchase panel, size guide, cart line, order summary
components/shop/         shop view + filters, cart/wishlist/checkout/contact views
components/effects/      TiltCard (3D tilt + glare), Reveal (scroll fade-up), Parallax
components/brand/        logo (inline SVG from /public/logo), category & social icons
data/products.ts         mock catalogue (16 products)
lib/                     site config, Zustand stores, filters, formatting, fly-to-cart
hooks/                   useHydrated, usePointerFine
scripts/                 placeholder art generator
```

## Design system

All colours come from the brand sheet and are defined once in `app/globals.css`:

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

| What                 | Where                                                                                                                                                                                        |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Product photos       | `public/images/products/*.svg` are generated placeholders. Add real photos and update `images` in `data/products.ts`. Transparent or soft-background shots, 4:5 or square, at least 1200 px. |
| Catalogue            | `data/products.ts`: names, prices (PKR), sizes, colours are mock data                                                                                                                        |
| Phone, email, hours  | `lib/site.ts` (marked `PLACEHOLDER`)                                                                                                                                                         |
| Sale discount        | `lib/site.ts` → `saleDiscountPercent` (banner reads "The Sale Edit" until it is set)                                                                                                         |
| Customer reviews     | `components/sections/reviews.tsx`: clearly labelled sample content                                                                                                                           |
| Instagram grid       | `components/sections/gallery.tsx`: swap for real posts or a feed integration                                                                                                                 |
| Map                  | `app/contact/page.tsx`: replace the placeholder with a Google Maps embed                                                                                                                     |
| About copy           | `app/about/page.tsx`                                                                                                                                                                         |
| Newsletter & contact | UI only. Connect `components/sections/newsletter.tsx` and `components/shop/contact-form.tsx` to your email provider or a Server Action                                                       |
| Checkout & payments  | UI only, with real validation and no payment. Integrate a gateway (e.g. JazzCash, Easypaisa, Stripe) server-side                                                                             |
| Promo codes          | `lib/store.ts` → `PROMO_CODES` (demo: `ORVI10`, `WELCOME15`)                                                                                                                                 |

## Notes

- The logo is inlined as SVG (`components/brand/logo.tsx`) from `public/logo/*.svg` so the wordmark renders in
  Cinzel. The original files draw it as `<text>`, and an SVG loaded through `<img>` cannot use web fonts.
- The cart and wishlist persist to `localStorage`, in the browser only.
- Shop filters live in the URL (`/shop?gender=women&category=heels&size=38&sort=price-asc`), so filtered views
  can be linked and shared.
