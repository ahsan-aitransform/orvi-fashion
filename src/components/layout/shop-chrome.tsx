import { Suspense, type ReactNode } from "react";
import { AccountSync } from "@/components/account-sync";
import { DeniedToast } from "@/components/denied-toast";
import { StoreSettingsProvider } from "@/components/store-settings";
import { getPublicSettings } from "@/server/queries/catalog";
import { Navbar } from "./navbar";
import { Footer } from "./footer";
import { CartSheet } from "./cart-sheet";

/** Storefront frame: navbar, main landmark, footer, cart drawer, and account/cart sync. */
export async function ShopChrome({ children }: { children: ReactNode }) {
  const settings = await getPublicSettings(); // cached ("settings" tag)
  return (
    <StoreSettingsProvider value={settings}>
      <Navbar />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer settings={settings} />
      <CartSheet />
      <AccountSync />
      <Suspense>
        <DeniedToast />
      </Suspense>
    </StoreSettingsProvider>
  );
}
