import Link from "next/link";
import { LeafMark } from "@/components/brand/logo";
import { ShopChrome } from "@/components/layout/shop-chrome";

export default function NotFound() {
  return (
    <ShopChrome>
      <section className="relative isolate flex min-h-[75svh] items-center overflow-hidden bg-navy text-ivory">
        <span
          aria-hidden
          className="arch absolute top-16 left-1/2 -z-10 h-[140%] w-[min(36rem,80vw)] -translate-x-1/2 border border-gold/30"
        />
        <div className="container-page flex flex-col items-center py-20 text-center">
          <LeafMark className="h-10 w-14" />
          <p className="mt-8 font-display text-[7rem] leading-none text-gold sm:text-[10rem]">404</p>
          <h1 className="display-md mt-4">A Step Too Far</h1>
          <p className="subhead mt-4 max-w-md text-ivory/85">
            The page you’re looking for has wandered off. Let’s get you back on your feet.
          </p>
          <div className="mt-10 flex flex-col gap-4 sm:flex-row">
            <Link
              href="/"
              className="inline-flex h-13 items-center justify-center rounded-full bg-gold px-9 text-sm font-semibold tracking-[0.2em] text-navy uppercase shadow-gold transition-transform hover:-translate-y-0.5"
            >
              Back home
            </Link>
            <Link
              href="/shop"
              className="inline-flex h-13 items-center justify-center rounded-full border border-ivory/40 px-9 text-sm tracking-[0.2em] uppercase transition-colors hover:border-gold hover:text-gold"
            >
              Shop all shoes
            </Link>
          </div>
        </div>
      </section>
    </ShopChrome>
  );
}
