import type { Metadata, Viewport } from "next";
import { Cinzel, Cormorant_Garamond, Montserrat } from "next/font/google";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { CartSheet } from "@/components/layout/cart-sheet";
import { Toaster } from "@/components/ui/sonner";
import { Providers } from "@/components/providers";
import { site } from "@/lib/site";
import "./globals.css";

const cinzel = Cinzel({ subsets: ["latin"], variable: "--font-cinzel", display: "swap" });
const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["italic", "normal"],
  variable: "--font-cormorant",
  display: "swap",
});
const montserrat = Montserrat({ subsets: ["latin"], variable: "--font-montserrat", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: "Orvi Fashion | Footwear for Every Step of Your Story",
    template: "%s | Orvi Fashion",
  },
  description: site.description,
  applicationName: site.name,
  keywords: [
    "shoes",
    "footwear",
    "Multan",
    "sneakers",
    "heels",
    "boots",
    "loafers",
    "sandals",
    "kids shoes",
    "Orvi Fashion",
  ],
  openGraph: {
    type: "website",
    siteName: site.name,
    locale: "en_PK",
    title: "Orvi Fashion | Step Into Elegance",
    description: site.description,
    images: [
      {
        url: "/images/store-front.jpg",
        width: 488,
        height: 740,
        alt: "The Orvi Fashion store on Nishter Road, Multan",
      },
    ],
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#1C2635" },
    { media: "(prefers-color-scheme: dark)", color: "#121A26" },
  ],
};

// Store-level structured data (LocalBusiness / ShoeStore).
const storeJsonLd = {
  "@context": "https://schema.org",
  "@type": "ShoeStore",
  name: site.name,
  url: site.url,
  image: `${site.url}/images/store-front.jpg`,
  logo: `${site.url}/logo/orvi-logo-navy.svg`,
  address: {
    "@type": "PostalAddress",
    streetAddress: site.address.street,
    addressLocality: site.address.city,
    addressRegion: site.address.region,
    addressCountry: site.address.country,
  },
  sameAs: [site.social.instagram, site.social.facebook, site.social.tiktok],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${cinzel.variable} ${cormorant.variable} ${montserrat.variable} h-full`}
    >
      <body className="grain flex min-h-full flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(storeJsonLd).replace(/</g, "\\u003c") }}
        />
        <Providers>
          <Navbar />
          <main id="main" className="flex-1">
            {children}
          </main>
          <Footer />
          <CartSheet />
          <Toaster position="top-center" />
        </Providers>
      </body>
    </html>
  );
}
