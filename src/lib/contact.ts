import { site } from "@/lib/site";
import type { PublicSettings } from "@/server/queries/catalog";

/** Contact details from Admin → Settings, falling back to src/lib/site.ts until they are filled in. */
export function contactDetails(s: PublicSettings) {
  const phone = s.phone?.trim() || site.phone;
  return {
    phone,
    phoneHref: `tel:${phone.replace(/[^\d+]/g, "")}`,
    whatsapp: s.whatsapp?.trim() || phone,
    email: s.email?.trim() || site.email,
    hours: s.hours?.trim() || site.hours,
    address: s.storeAddress?.trim() || `${site.address.street}, ${site.address.city}, Pakistan`,
  };
}
