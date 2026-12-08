import type { Metadata } from "next";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ContactForm } from "@/components/shop/contact-form";
import { Reveal } from "@/components/effects/reveal";
import { LeafMark } from "@/components/brand/logo";
import { site } from "@/lib/site";
import { contactDetails } from "@/lib/contact";
import { getPublicSettings } from "@/server/queries/catalog";

export const metadata: Metadata = {
  title: "Visit & Contact",
  description: `Visit Orvi Fashion on ${site.address.street}, ${site.address.city}, or send us a message.`,
  alternates: { canonical: "/contact" },
};

export default async function ContactPage() {
  const contact = contactDetails(await getPublicSettings());
  const details = [
    { icon: MapPin, label: "Address", value: contact.address },
    { icon: Clock, label: "Hours", value: contact.hours },
    { icon: Phone, label: "Phone", value: contact.phone, href: contact.phoneHref },
    { icon: Mail, label: "Email", value: contact.email, href: `mailto:${contact.email}` },
  ];
  return (
    <>
      <PageHeader
        eyebrow="Visit us"
        title="Come Say Hello"
        subtitle={`Now open on ${site.address.street}, ${site.address.city}`}
      />
      <div className="container-page grid gap-12 py-14 lg:grid-cols-[1fr_1.2fr] lg:gap-20 lg:py-20">
        <Reveal className="space-y-8">
          <ul className="space-y-5">
            {details.map(({ icon: Icon, label, value, href }) => (
              <li key={label} className="flex gap-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-navy text-gold">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span>
                  <span className="eyebrow block text-gold-text">{label}</span>
                  {href ? (
                    <a href={href} className="mt-1 block hover:underline">
                      {value}
                    </a>
                  ) : (
                    <span className="mt-1 block">{value}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>

          {/* Map placeholder: replace with a Google Maps embed for the store location. */}
          <div
            role="img"
            aria-label={`Map placeholder for ${site.address.street}, ${site.address.city}`}
            className="relative grid aspect-[4/3] place-items-center overflow-hidden rounded-[2rem] bg-card"
          >
            <svg
              aria-hidden
              className="absolute inset-0 size-full text-border"
              viewBox="0 0 400 300"
              preserveAspectRatio="none"
            >
              <g stroke="currentColor" strokeWidth="10" fill="none">
                <path d="M-20 210 C80 190 160 230 420 170" />
                <path d="M140 -20 L180 320" />
                <path d="M-20 80 L420 110" strokeWidth="6" />
                <path d="M300 -20 L260 320" strokeWidth="6" />
              </g>
            </svg>
            <div className="relative flex flex-col items-center">
              <span className="grid size-16 place-items-center rounded-full bg-navy shadow-lift">
                <LeafMark className="h-6 w-8" />
              </span>
              <span className="mt-3 rounded-full bg-background px-4 py-1.5 text-xs font-semibold tracking-[0.14em] uppercase shadow-soft">
                Orvi · {site.address.street}
              </span>
              <span className="mt-2 text-xs text-muted-foreground">Map placeholder</span>
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.1} className="rounded-[2rem] bg-card p-6 sm:p-10">
          <h2 className="display-md">Send a Message</h2>
          <p className="subhead mt-2 mb-8 text-muted-foreground">
            Questions about sizing, an order, or the store? We’re happy to help.
          </p>
          <ContactForm />
        </Reveal>
      </div>
    </>
  );
}
