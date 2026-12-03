import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Heart, LayoutDashboard, Mail, MapPin, Package, Phone, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth/session";
import { isStaff, ROLE_LABEL } from "@/lib/auth/roles";
import { formatPkPhone } from "@/lib/phone";
import { MyOrders } from "@/components/account/my-orders";

export const metadata: Metadata = { title: "My account", robots: { index: false } };

export default function AccountPage({ searchParams }: PageProps<"/account">) {
  return (
    <>
      <PageHeader eyebrow="My account" title="Your Orvi Account" />
      <div className="container-page py-12 lg:py-16">
        <Suspense fallback={<Skeleton className="h-56 max-w-3xl rounded-[1.75rem]" />}>
          <AccountDetails searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}

async function AccountDetails({ searchParams }: Pick<PageProps<"/account">, "searchParams">) {
  const user = await requireUser("/account");
  const sp = await searchParams;
  const page = Math.max(1, Math.min(1000, Number(sp.page) || 1));
  const staff = isStaff(user.role);

  return (
    <div className="grid max-w-4xl gap-6">
      <div className="rounded-[1.75rem] bg-card p-6 shadow-soft ring-1 ring-border sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="eyebrow text-gold-text">Signed in as</p>
            <h2 className="mt-2 font-display text-2xl tracking-wide">{user.name}</h2>
          </div>
          {user.role !== "customer" && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-soft/40 px-3 py-1 text-xs font-semibold tracking-[0.15em] text-gold-text uppercase">
              <ShieldCheck className="size-3.5" aria-hidden /> {ROLE_LABEL[user.role]}
            </span>
          )}
        </div>
        <dl className="mt-6 grid gap-3 text-sm">
          <div className="flex items-center gap-3">
            <dt className="sr-only">Email</dt>
            <Mail className="size-4 text-muted-foreground" aria-hidden />
            <dd>{user.email}</dd>
          </div>
          {user.phone && (
            <div className="flex items-center gap-3">
              <dt className="sr-only">Mobile</dt>
              <Phone className="size-4 text-muted-foreground" aria-hidden />
              <dd>{formatPkPhone(user.phone)}</dd>
            </div>
          )}
        </dl>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          {staff && (
            <Link
              href="/admin"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-navy px-6 text-xs font-semibold tracking-[0.18em] text-ivory uppercase hover:bg-navy-raised"
            >
              <LayoutDashboard className="size-4" aria-hidden /> Open admin
            </Link>
          )}
          <SignOutButton className="h-11 rounded-full border px-6 text-xs font-semibold tracking-[0.18em] uppercase hover:border-gold hover:text-gold-text" />
        </div>
      </div>

      <nav aria-label="Account" className="grid gap-3 sm:grid-cols-3">
        {[
          { href: "#orders", label: "Orders", text: "Track and review", icon: Package },
          { href: "/account/addresses", label: "Addresses", text: "Saved for checkout", icon: MapPin },
          { href: "/wishlist", label: "Wishlist", text: "Styles you love", icon: Heart },
        ].map((l) => (
          <Link
            key={l.href}
            href={l.href}
            prefetch={l.href.startsWith("/account") ? false : undefined}
            className="flex items-center gap-4 rounded-[1.5rem] bg-card p-5 ring-1 ring-border transition-colors hover:ring-gold"
          >
            <span className="grid size-11 place-items-center rounded-full bg-navy text-gold">
              <l.icon className="size-5" aria-hidden />
            </span>
            <span>
              <span className="block font-medium">{l.label}</span>
              <span className="text-xs text-muted-foreground">{l.text}</span>
            </span>
          </Link>
        ))}
      </nav>

      <MyOrders userId={user.id} page={page} />
    </div>
  );
}
