"use client";

import { createContext, use, type ReactNode } from "react";
import type { PublicSettings } from "@/server/queries/catalog";

const SettingsContext = createContext<PublicSettings | null>(null);

/** Store settings (delivery fee, free-delivery threshold, contact) for Client Components. */
export function StoreSettingsProvider({ value, children }: { value: PublicSettings; children: ReactNode }) {
  return <SettingsContext value={value}>{children}</SettingsContext>;
}

export function useStoreSettings() {
  const value = use(SettingsContext);
  if (!value) throw new Error("useStoreSettings must be used inside StoreSettingsProvider");
  return value;
}
