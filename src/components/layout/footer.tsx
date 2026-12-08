import Link from "next/link";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { FacebookIcon, InstagramIcon, TikTokIcon } from "@/components/brand/icons";
import { site } from "@/lib/site";
import { contactDetails } from "@/lib/contact";
import type { PublicSettings } from "@/server/queries/catalog";

const columns = [
  {
    title: "Shop",
    links: [
      { label: "Women", href: "/shop?gender=women" },
      { label: "Men", href: "/shop?gender=men" },
      { label: "Kids", href: "/shop?gender=kids" },
      { label: "New Arrivals", href: "/shop?filter=new" },
      { label: "Sale", href: "/shop?filter=sale" },
    ],
  },
  {
    title: "Orvi",
    links: [
      { label: "Our Story", href: "/about" },
      { label: "Track Order", href: "/track" },
      { label: "Visit the Store", href: "/contact" },
      { label: "Wishlist", href: "/wishlist" },
      { label: "Your Bag", href: "/cart" },
    ],
  },
];

const payments = ["Visa", "Mastercard", "JazzCash", "Easypaisa", "Cash on Delivery"];

/** Midnight footer (brand sheet: "Midnight · footer, dark"). */
export function Footer({ settings }: { settings: PublicSettings }) {
  const contact = contactDetails(settings);
  return (
    <footer className="bg-midnight text-ivory">
      <div className="container-page grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.3fr] lg:py-20">
        <div>
          <Logo variant="white" className="h-24 w-auto" />
          <p className="subhead mt-6 max-w-xs text-ivory/80">{site.tagline}</p>
          <div className="mt-6 flex gap-2">
            {[
              { href: site.social.instagram, label: "Instagram", Icon: InstagramIcon },
              { href: site.social.facebook, label: "Facebook", Icon: FacebookIcon },
              { href: site.social.tiktok, label: "TikTok", Icon: TikTokIcon },
            ].map(({ href, label, Icon }) => (
              <a
                key={label}
                href={href}
                aria-label={`Orvi Fashion on ${label}`}
                className="grid size-10 place-items-center rounded-full border border-ivory/15 transition-colors hover:border-gold hover:text-gold"
              >
                <Icon className="size-[18px]" />
              </a>
            ))}
          </div>
        </div>

        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="eyebrow text-gold">{col.title}</h2>
            <ul className="mt-5 space-y-3 text-sm">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-ivory/75 transition-colors hover:text-gold">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}

        <div>
          <h2 className="eyebrow text-gold">Visit Us</h2>
          <address className="mt-5 space-y-3 text-sm text-ivory/75 not-italic">
            <p className="flex gap-3">
              <MapPin className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />
              {contact.address}
            </p>
            <p className="flex gap-3">
              <Clock className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />
              {contact.hours}
            </p>
            <p className="flex gap-3">
              <Phone className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />
              <a href={contact.phoneHref} className="hover:text-gold">
                {contact.phone}
              </a>
            </p>
            <p className="flex gap-3">
              <Mail className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />
              <a href={`mailto:${contact.email}`} className="hover:text-gold">
                {contact.email}
              </a>
            </p>
          </address>
        </div>
      </div>

      <div className="border-t border-ivory/10">
        <div className="container-page flex flex-col items-center justify-between gap-4 py-6 text-xs text-ivory/60 md:flex-row">
          <p>© 2026 Orvi Fashion. All rights reserved.</p>
          <ul className="flex flex-wrap justify-center gap-2" aria-label="Accepted payment methods">
            {payments.map((p) => (
              <li
                key={p}
                className="rounded-md border border-ivory/15 px-2.5 py-1 font-medium tracking-wide text-ivory/80"
              >
                {p}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
