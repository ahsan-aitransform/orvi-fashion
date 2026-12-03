"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Heart, Menu, Search, ShoppingBag, UserRound } from "lucide-react";
import { LogoLockup } from "@/components/brand/logo";
import { InstagramIcon, FacebookIcon, TikTokIcon } from "@/components/brand/icons";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { SearchDialog } from "./search-dialog";
import { ThemeToggle } from "./theme-toggle";
import { mainNav, site } from "@/lib/site";
import { cn } from "@/lib/utils";
import { useCart, useWishlist } from "@/lib/store";
import { useHydrated } from "@/hooks/use-hydrated";
import { CART_TARGET_ID } from "@/lib/fly-to-cart";

const iconBtn =
  "relative grid size-10 place-items-center rounded-full text-ivory transition-colors hover:bg-ivory/10 hover:text-gold";

/** Sticky navy glass navbar, matching the hero mockup. Stays navy in both colour modes. */
export function Navbar() {
  const hydrated = useHydrated();
  const count = useCart((s) => s.items.reduce((n, i) => n + i.quantity, 0));
  const wishCount = useWishlist((s) => s.ids.length);
  const openCart = useCart((s) => s.setOpen);
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="glass sticky top-0 z-50 border-b border-ivory/10 bg-navy/95 text-ivory">
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-gold px-4 py-2 text-navy focus:not-sr-only focus:absolute focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <nav aria-label="Main" className="container-page flex h-16 items-center justify-between gap-4 lg:h-20">
        <Link href="/" aria-label="Orvi Fashion home" className="shrink-0 rounded-md">
          <LogoLockup />
        </Link>

        {/* Active-state links read the URL, so they sit in Suspense; the fallback is the same list, unhighlighted. */}
        <Suspense fallback={<DesktopLinks active={null} />}>
          <ActiveDesktopLinks />
        </Suspense>

        <div className="flex items-center gap-1 sm:gap-2">
          <SearchDialog
            trigger={
              <button type="button" aria-label="Search" className={cn(iconBtn, "hidden sm:grid")}>
                <Search className="size-5" />
              </button>
            }
          />
          <Link
            href="/wishlist"
            aria-label={`Wishlist${hydrated && wishCount ? `, ${wishCount} items` : ""}`}
            className={cn(iconBtn, "hidden sm:grid")}
          >
            <Heart className="size-5" />
            {hydrated && wishCount > 0 && <Badge>{wishCount}</Badge>}
          </Link>
          {/* Signed-out visitors are sent to /login by proxy.ts, then back here. */}
          <Link href="/account" prefetch={false} aria-label="My account" className={cn(iconBtn, "hidden sm:grid")}>
            <UserRound className="size-5" />
          </Link>
          <ThemeToggle className="hidden text-ivory hover:text-gold lg:grid" />
          <button
            type="button"
            onClick={() => openCart(true)}
            aria-label={`Open cart${hydrated ? `, ${count} items` : ""}`}
            className={iconBtn}
          >
            <span id={CART_TARGET_ID} className="grid place-items-center">
              <ShoppingBag className="size-5" />
            </span>
            {hydrated && count > 0 && <Badge>{count}</Badge>}
          </button>

          {/* Mobile menu */}
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <button type="button" aria-label="Open menu" className={cn(iconBtn, "lg:hidden")}>
                <Menu className="size-6" />
              </button>
            </SheetTrigger>
            <SheetContent
              side="right"
              className="w-[86vw] border-ivory/10 bg-navy p-0 text-ivory sm:max-w-sm [&>button]:text-ivory"
            >
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <SheetDescription className="sr-only">Site navigation</SheetDescription>
              <div className="flex h-full flex-col px-7 pt-8 pb-10">
                <LogoLockup />
                <Suspense fallback={<MobileLinks active={null} onNavigate={() => setMenuOpen(false)} />}>
                  <ActiveMobileLinks onNavigate={() => setMenuOpen(false)} />
                </Suspense>
                <div className="mt-8 flex flex-col gap-3 text-sm tracking-[0.18em] uppercase">
                  <Link
                    href="/wishlist"
                    onNavigate={() => setMenuOpen(false)}
                    className="flex items-center gap-3 hover:text-gold"
                  >
                    <Heart className="size-4" /> Wishlist
                  </Link>
                  <Link
                    href="/account"
                    prefetch={false}
                    onNavigate={() => setMenuOpen(false)}
                    className="flex items-center gap-3 hover:text-gold"
                  >
                    <UserRound className="size-4" /> My account
                  </Link>
                  <Link href="/about" onNavigate={() => setMenuOpen(false)} className="hover:text-gold">
                    Our Story
                  </Link>
                  <Link href="/contact" onNavigate={() => setMenuOpen(false)} className="hover:text-gold">
                    Visit the store
                  </Link>
                </div>
                <div className="mt-auto flex items-center gap-2">
                  <SearchDialog
                    trigger={
                      <button type="button" aria-label="Search" className={iconBtn}>
                        <Search className="size-5" />
                      </button>
                    }
                  />
                  <ThemeToggle className="text-ivory" />
                  <span className="mx-2 h-6 w-px bg-ivory/15" />
                  <a href={site.social.instagram} aria-label="Instagram" className={iconBtn}>
                    <InstagramIcon className="size-5" />
                  </a>
                  <a href={site.social.facebook} aria-label="Facebook" className={iconBtn}>
                    <FacebookIcon className="size-5" />
                  </a>
                  <a href={site.social.tiktok} aria-label="TikTok" className={iconBtn}>
                    <TikTokIcon className="size-5" />
                  </a>
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </header>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="absolute top-0.5 right-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-gold px-1 text-[0.65rem] leading-none font-semibold text-navy">
      {children}
    </span>
  );
}

type NavItem = (typeof mainNav)[number];

/** The nav item matching the current URL: /shop plus every query param in the item's href. */
function useActiveNav(): NavItem["href"] | null {
  const pathname = usePathname();
  const sp = useSearchParams();
  if (pathname !== "/shop") return null;
  const match = mainNav.find((item) => {
    const q = new URLSearchParams(item.href.split("?")[1]);
    return [...q.entries()].every(([k, v]) => sp.get(k) === v);
  });
  return match?.href ?? null;
}

function ActiveDesktopLinks() {
  return <DesktopLinks active={useActiveNav()} />;
}
function ActiveMobileLinks({ onNavigate }: { onNavigate: () => void }) {
  return <MobileLinks active={useActiveNav()} onNavigate={onNavigate} />;
}

function DesktopLinks({ active }: { active: string | null }) {
  return (
    <ul className="hidden items-center gap-8 lg:flex xl:gap-12">
      {mainNav.map((item) => {
        const isActive = active === item.href;
        const isSale = "sale" in item;
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "group relative py-2 text-[0.8rem] font-medium tracking-[0.2em] uppercase transition-colors",
                isActive ? "text-ivory" : isSale ? "text-sale-soft hover:text-ivory" : "text-gold hover:text-ivory",
              )}
            >
              {item.label}
              {/* Underline: shown on hover, and kept (in gold) for the active tab */}
              <span
                className={cn(
                  "absolute inset-x-0 -bottom-1 h-0.5 origin-left rounded-full transition-transform duration-300",
                  isActive ? "scale-x-100 bg-gold" : "scale-x-0 bg-current group-hover:scale-x-100",
                )}
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function MobileLinks({ active, onNavigate }: { active: string | null; onNavigate: () => void }) {
  return (
    <ul className="mt-12 space-y-1">
      {mainNav.map((item) => {
        const isActive = active === item.href;
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onNavigate={onNavigate}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex items-center justify-between border-b border-ivory/10 py-4 font-display text-2xl tracking-wide transition-colors hover:text-gold",
                isActive && "text-gold",
              )}
            >
              {item.label}
              {isActive && <span aria-hidden className="size-1.5 rounded-full bg-gold" />}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
