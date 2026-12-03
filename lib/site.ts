// Central store details. Values marked PLACEHOLDER must be replaced before launch.
export const site = {
  name: "Orvi Fashion",
  shortName: "Orvi",
  tagline: "Footwear for every step of your story.",
  description:
    "Sneakers, heels, formal and casual shoes for men, women and kids. Shop the latest collection online or visit our new store on Nishter Road, Multan.",
  /** Set NEXT_PUBLIC_SITE_URL in production; used for canonical URLs, sitemap and Open Graph. */
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  address: {
    street: "Nishter Road",
    city: "Multan",
    region: "Punjab",
    country: "PK",
  },
  /**
   * Discount shown on the red sale banner, e.g. 20 → "Up to 20% Off".
   * PLACEHOLDER: left unset until the real offer is confirmed.
   */
  saleDiscountPercent: undefined as number | undefined,
  phone: "+92 300 0000000", // PLACEHOLDER
  email: "hello@orvifashion.pk", // PLACEHOLDER
  hours: "Mon–Sun · 11 AM – 10 PM", // PLACEHOLDER
  social: {
    handle: "@orvifashionofficial",
    instagram: "https://www.instagram.com/orvifashionofficial",
    facebook: "https://www.facebook.com/orvifashionofficial",
    tiktok: "https://www.tiktok.com/@orvifashionofficial",
  },
  freeShippingThreshold: 5000,
  shippingFee: 250,
} as const;

export const mainNav = [
  { label: "Women", href: "/shop?gender=women" },
  { label: "Men", href: "/shop?gender=men" },
  { label: "Kids", href: "/shop?gender=kids" },
  { label: "New Arrivals", href: "/shop?filter=new" },
  { label: "Sale", href: "/shop?filter=sale", sale: true },
] as const;
