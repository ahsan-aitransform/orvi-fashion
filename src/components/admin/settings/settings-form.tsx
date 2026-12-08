"use client";

import { useId, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveSettings } from "@/server/actions/settings";
import type { SettingsInput } from "@/lib/validation/settings";

const card = "rounded-2xl bg-card p-5 shadow-soft ring-1 ring-border sm:p-6";
const title = "mb-4 text-xs font-semibold tracking-[0.2em] text-muted-foreground uppercase";

export type SettingsValues = {
  deliveryFee: number;
  freeDeliveryThreshold: number;
  storeAddress: string;
  phone: string;
  whatsapp: string;
  email: string;
  hours: string;
};

export function SettingsForm({ initial }: { initial: SettingsValues }) {
  const uid = useId();
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [pending, start] = useTransition();

  const field = (k: keyof SettingsValues, label: string, hint?: string, props: React.ComponentProps<"input"> = {}) => (
    <div>
      <Label htmlFor={`${uid}-${k}`}>{label}</Label>
      <Input
        id={`${uid}-${k}`}
        name={k}
        defaultValue={String(initial[k] ?? "")}
        aria-invalid={!!errors[k]}
        aria-describedby={`${uid}-${k}-hint`}
        className="mt-1.5"
        {...props}
      />
      <p
        id={`${uid}-${k}-hint`}
        className={errors[k] ? "mt-1 text-xs text-sale" : "mt-1 text-xs text-muted-foreground"}
      >
        {errors[k]?.[0] ?? hint}
      </p>
    </div>
  );

  return (
    <form
      className="grid max-w-3xl gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const input = Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v)])) as unknown as SettingsInput;
        start(async () => {
          const r = await saveSettings(input);
          if (!r.ok) {
            setErrors(r.fieldErrors ?? {});
            if (!r.fieldErrors) toast.error(r.error);
            return;
          }
          setErrors({});
          toast.success("Settings saved. The shop shows them now.");
        });
      }}
    >
      <section className={card}>
        <h2 className={title}>Delivery</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {field("deliveryFee", "Delivery fee (Rs)", "Charged on orders below the free-delivery amount.", {
            inputMode: "numeric",
          })}
          {field(
            "freeDeliveryThreshold",
            "Free delivery from (Rs)",
            "Order subtotal at which delivery becomes free. 0 = always free.",
            {
              inputMode: "numeric",
            },
          )}
        </div>
      </section>

      <section className={card}>
        <h2 className={title}>Contact details on the website</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            {field("storeAddress", "Store address", "Shown in the footer and on the contact page.")}
          </div>
          {field("phone", "Phone", "Footer and contact page.", { inputMode: "tel", autoComplete: "off" })}
          {field("whatsapp", "WhatsApp number", "For WhatsApp buttons. Empty = same as phone.", {
            inputMode: "tel",
            autoComplete: "off",
          })}
          {field("email", "Email", "Footer and contact page.", { type: "email", autoComplete: "off" })}
          {field("hours", "Opening hours", "e.g. Mon–Sun · 11 AM – 10 PM")}
        </div>
      </section>

      <div>
        <Button type="submit" className="h-11 rounded-full px-8" disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} Save settings
        </Button>
      </div>
    </form>
  );
}
