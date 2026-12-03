import type { ReactNode } from "react";
import { LeafMark } from "@/components/brand/logo";

/** Split card for login / register / invite: navy arch panel beside the form. */
export function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <section className="container-page py-10 lg:py-16">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-[2rem] bg-card shadow-lift ring-1 ring-border lg:grid-cols-[0.9fr_1fr]">
        <div
          aria-hidden
          className="relative isolate hidden overflow-hidden bg-navy p-10 text-ivory lg:flex lg:flex-col lg:justify-between"
        >
          <span className="arch absolute -bottom-24 left-1/2 -z-10 h-[115%] w-[78%] -translate-x-1/2 border border-gold/30" />
          <span className="arch absolute -bottom-24 left-1/2 -z-10 h-[95%] w-[58%] -translate-x-1/2 border border-gold/15" />
          <LeafMark className="h-8 w-11" />
          <div>
            <p className="font-display text-3xl leading-tight tracking-wide">
              Step Into <span className="text-gold">Elegance</span>
            </p>
            <p className="subhead mt-3 text-ivory/80">Footwear for every step of your story.</p>
          </div>
        </div>

        <div className="p-6 sm:p-10 lg:p-12">
          <p className="eyebrow text-gold-text">{eyebrow}</p>
          <h1 className="display-md mt-3">{title}</h1>
          {subtitle && <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 border-t pt-6 text-sm text-muted-foreground">{footer}</div>}
        </div>
      </div>
    </section>
  );
}
