"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useLayoutEffect, useState } from "react";
import { Controller, useForm, useWatch, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { Banknote, Check, Landmark, Loader2, ShoppingBag, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { OrderSummary } from "@/components/product/order-summary";
import { EmptyState } from "./empty-state";
import { useCart } from "@/lib/store";
import { formatPrice } from "@/lib/format";
import { formatPkPhone } from "@/lib/phone";
import { PAYMENT_LABEL, PROVINCES } from "@/lib/orders";
import { paymentMethodSchema, shippingSchema } from "@/lib/validation/checkout";
import { cn } from "@/lib/utils";
import { useHydrated } from "@/hooks/use-hydrated";
import { useCartQuote } from "@/hooks/use-cart-quote";
import { placeOrder } from "@/server/actions/checkout";
import type { SavedAddress } from "@/server/queries/addresses";

// Same rules as the server (placeOrder re-validates everything).
const schema = shippingSchema.extend({ paymentMethod: paymentMethodSchema, saveAddress: z.boolean() });
type FormValues = z.input<typeof schema>;
type FormOutput = z.output<typeof schema>;

const steps: { title: string; fields: FieldPath<FormValues>[] }[] = [
  { title: "Shipping", fields: ["fullName", "phone", "email", "address", "city", "province", "postalCode", "note"] },
  { title: "Payment", fields: ["paymentMethod"] },
  { title: "Review", fields: [] },
];

const fromAddress = (a: SavedAddress) => ({
  fullName: a.fullName,
  phone: formatPkPhone(a.phone),
  address: a.address,
  city: a.city,
  province: (a.province ?? "") as FormValues["province"],
  postalCode: a.postalCode ?? "",
});

export type CheckoutAccount = { name: string; email: string; phone: string | null } | null;

export function CheckoutForm({ account, addresses }: { account: CheckoutAccount; addresses: SavedAddress[] }) {
  const hydrated = useHydrated();
  const router = useRouter();
  const items = useCart((s) => s.items);
  const couponCode = useCart((s) => s.couponCode);
  const { quote, stale, refresh } = useCartQuote(items, couponCode);
  const [step, setStep] = useState(0);
  const [placing, setPlacing] = useState(false);
  const uid = useId();

  // Each visit is a fresh checkout: reset when the page is hidden by navigation.
  useLayoutEffect(
    () => () => {
      setPlacing(false);
      setStep(0);
    },
    [],
  );

  const preferred = addresses.find((a) => a.isDefault) ?? addresses[0];
  const form = useForm<FormValues, unknown, FormOutput>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    defaultValues: {
      fullName: preferred?.fullName ?? account?.name ?? "",
      phone: preferred ? formatPkPhone(preferred.phone) : account?.phone ? formatPkPhone(account.phone) : "",
      email: account?.email ?? "",
      address: preferred?.address ?? "",
      city: preferred?.city ?? "",
      province: (preferred?.province ?? "") as FormValues["province"],
      postalCode: preferred?.postalCode ?? "",
      note: "",
      paymentMethod: "cod",
      saveAddress: !!account && addresses.length === 0,
    },
  });
  const { register, handleSubmit, trigger, control, formState, reset, getValues } = form;
  const { errors } = formState;
  const v = useWatch({ control });

  async function next() {
    const ok = await trigger(steps[step].fields, { shouldFocus: true });
    if (ok) {
      setStep((s) => s + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  const blocked = !quote || stale || quote.lines.some((l) => l.problem) || !!quote.couponError;

  const onSubmit = handleSubmit(async () => {
    if (!quote || blocked) return;
    const raw = getValues();
    const { paymentMethod, saveAddress, ...shipping } = raw;
    setPlacing(true);
    const r = await placeOrder({
      lines: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
      couponCode,
      shipping,
      paymentMethod: paymentMethod as "cod" | "bank_transfer",
      saveAddress: !!account && saveAddress,
      expectedTotal: quote.total,
    });
    if (!r.ok) {
      setPlacing(false);
      toast.error(r.error);
      refresh();
      return;
    }
    // The server already emptied the saved cart; forget this device's copy without another call.
    useCart.setState({ items: [], couponCode: null });
    router.push(r.data.href);
  });

  if (!hydrated) return <Skeleton className="h-[32rem] rounded-[2rem] bg-card" />;

  if (placing && items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 py-24 text-center" role="status">
        <Loader2 className="size-8 animate-spin text-gold-text" aria-hidden />
        <p className="subhead">Opening your order…</p>
      </div>
    );
  }

  if (items.length === 0) {
    return <EmptyState icon={ShoppingBag} title="Nothing to check out" text="Add a pair or two to your bag first." />;
  }

  const field = (name: FieldPath<FormValues>) => ({
    id: `${uid}-${name}`,
    "aria-invalid": !!errors[name as keyof typeof errors],
    "aria-describedby": errors[name as keyof typeof errors] ? `${uid}-${name}-error` : undefined,
  });
  const err = (name: keyof typeof errors) =>
    errors[name] ? (
      <p id={`${uid}-${name}-error`} className="mt-1.5 text-xs text-sale">
        {errors[name]?.message as string}
      </p>
    ) : null;
  const inputCls = "h-12 rounded-xl bg-background";
  const optional = <span className="font-normal text-muted-foreground">(optional)</span>;
  const problemLine = quote?.lines.find((l) => l.problem);

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_24rem] lg:gap-14">
      <div>
        {/* Stepper */}
        <ol className="mb-10 flex items-center gap-3" aria-label="Checkout steps">
          {steps.map((s, i) => (
            <li key={s.title} className="flex flex-1 items-center gap-3" aria-current={i === step ? "step" : undefined}>
              <span
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-full border text-sm font-semibold transition-colors",
                  i < step && "border-gold bg-gold text-navy",
                  i === step && "border-primary bg-primary text-primary-foreground",
                )}
              >
                {i < step ? <Check className="size-4" aria-hidden /> : i + 1}
              </span>
              <span className={cn("eyebrow hidden sm:inline", i !== step && "text-muted-foreground")}>{s.title}</span>
              {i < steps.length - 1 && <span className="h-px flex-1 bg-border" aria-hidden />}
            </li>
          ))}
        </ol>

        <form
          noValidate
          onSubmit={(e) => {
            // Enter on an earlier step advances instead of placing the order.
            if (step < steps.length - 1) {
              e.preventDefault();
              void next();
            } else {
              void onSubmit(e);
            }
          }}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.3 }}
            >
              {step === 0 && (
                <fieldset className="grid gap-5 sm:grid-cols-2">
                  <legend className="mb-6 font-display text-2xl">Shipping details</legend>
                  {addresses.length > 0 && (
                    <div className="sm:col-span-2">
                      <p className="eyebrow mb-3 text-muted-foreground">Saved addresses</p>
                      <div className="flex flex-wrap gap-2">
                        {addresses.map((a) => (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() =>
                              reset(
                                { ...getValues(), ...fromAddress(a), saveAddress: false },
                                { keepDefaultValues: true },
                              )
                            }
                            className={cn(
                              "rounded-2xl border bg-background px-4 py-3 text-left text-sm transition-colors hover:border-gold",
                              v.address === a.address && v.city === a.city && "border-primary shadow-soft",
                            )}
                          >
                            <span className="block font-medium">{a.label}</span>
                            <span className="text-xs text-muted-foreground">
                              {a.address}, {a.city}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="sm:col-span-2">
                    <Label htmlFor={`${uid}-fullName`}>Full name</Label>
                    <Input
                      {...register("fullName")}
                      {...field("fullName")}
                      autoComplete="name"
                      className={cn(inputCls, "mt-2")}
                    />
                    {err("fullName")}
                  </div>
                  <div>
                    <Label htmlFor={`${uid}-phone`}>Mobile number</Label>
                    <Input
                      {...register("phone")}
                      {...field("phone")}
                      type="tel"
                      autoComplete="tel"
                      placeholder="0300 1234567"
                      className={cn(inputCls, "mt-2")}
                    />
                    {err("phone")}
                  </div>
                  <div>
                    <Label htmlFor={`${uid}-email`}>Email {optional}</Label>
                    <Input
                      {...register("email")}
                      {...field("email")}
                      type="email"
                      autoComplete="email"
                      placeholder="For your order confirmation"
                      className={cn(inputCls, "mt-2")}
                    />
                    {err("email")}
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor={`${uid}-address`}>Address</Label>
                    <Input
                      {...register("address")}
                      {...field("address")}
                      autoComplete="street-address"
                      placeholder="House, street, area / sector"
                      className={cn(inputCls, "mt-2")}
                    />
                    {err("address")}
                  </div>
                  <div>
                    <Label htmlFor={`${uid}-city`}>City</Label>
                    <Input
                      {...register("city")}
                      {...field("city")}
                      autoComplete="address-level2"
                      className={cn(inputCls, "mt-2")}
                    />
                    {err("city")}
                  </div>
                  <div>
                    <Label htmlFor={`${uid}-province`}>Province</Label>
                    <Controller
                      control={control}
                      name="province"
                      render={({ field: f }) => (
                        <Select value={f.value || undefined} onValueChange={f.onChange}>
                          <SelectTrigger
                            {...field("province")}
                            onBlur={f.onBlur}
                            className={cn(inputCls, "mt-2 w-full data-[size=default]:h-12")}
                          >
                            <SelectValue placeholder="Choose province" />
                          </SelectTrigger>
                          <SelectContent>
                            {PROVINCES.map((p) => (
                              <SelectItem key={p} value={p}>
                                {p}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                    {err("province")}
                  </div>
                  <div>
                    <Label htmlFor={`${uid}-postalCode`}>Postal code {optional}</Label>
                    <Input
                      {...register("postalCode")}
                      {...field("postalCode")}
                      inputMode="numeric"
                      autoComplete="postal-code"
                      className={cn(inputCls, "mt-2")}
                    />
                    {err("postalCode")}
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor={`${uid}-note`}>Delivery note {optional}</Label>
                    <Textarea
                      {...register("note")}
                      {...field("note")}
                      rows={2}
                      placeholder="Landmark, best time to call…"
                      className="mt-2 rounded-xl bg-background"
                    />
                    {err("note")}
                  </div>
                  {account && (
                    <Controller
                      control={control}
                      name="saveAddress"
                      render={({ field: f }) => (
                        <Label className="flex cursor-pointer items-center gap-3 text-sm font-normal sm:col-span-2">
                          <Checkbox checked={f.value} onCheckedChange={(c) => f.onChange(c === true)} />
                          Save this address to my account
                        </Label>
                      )}
                    />
                  )}
                </fieldset>
              )}

              {step === 1 && (
                <fieldset>
                  <legend className="mb-6 font-display text-2xl">Payment</legend>
                  <Controller
                    control={control}
                    name="paymentMethod"
                    render={({ field: f }) => (
                      <RadioGroup
                        value={f.value}
                        onValueChange={f.onChange}
                        className="grid gap-3 sm:grid-cols-2"
                        aria-label="Payment method"
                      >
                        {[
                          { value: "cod", label: PAYMENT_LABEL.cod, icon: Banknote },
                          { value: "bank_transfer", label: PAYMENT_LABEL.bank_transfer, icon: Landmark },
                          { value: "jazzcash", label: PAYMENT_LABEL.jazzcash, icon: Smartphone, soon: true },
                          { value: "easypaisa", label: PAYMENT_LABEL.easypaisa, icon: Smartphone, soon: true },
                        ].map((o) => (
                          <Label
                            key={o.value}
                            htmlFor={`${uid}-m-${o.value}`}
                            className={cn(
                              "flex items-center gap-3 rounded-2xl border bg-background p-5 transition-colors",
                              o.soon ? "cursor-not-allowed opacity-60" : "cursor-pointer",
                              f.value === o.value && "border-primary shadow-soft",
                            )}
                          >
                            <RadioGroupItem id={`${uid}-m-${o.value}`} value={o.value} disabled={o.soon} />
                            <o.icon className="size-5 text-gold-text" aria-hidden />
                            <span className="flex-1">{o.label}</span>
                            {o.soon && (
                              <span className="rounded-full bg-muted px-2.5 py-0.5 text-[0.65rem] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                                Coming soon
                              </span>
                            )}
                          </Label>
                        ))}
                      </RadioGroup>
                    )}
                  />
                  {err("paymentMethod")}
                  <p className="mt-6 rounded-2xl bg-card p-5 text-sm leading-relaxed text-muted-foreground">
                    {v.paymentMethod === "bank_transfer"
                      ? "After you place the order we’ll show our bank details. Transfer the total with your order number as the reference, then upload a screenshot of the receipt. We confirm your order once the payment is verified."
                      : "Pay in cash when your order arrives. We’ll call you to confirm the order before it ships, so please keep your phone nearby."}
                  </p>
                </fieldset>
              )}

              {step === 2 && (
                <section aria-labelledby={`${uid}-review`}>
                  <h2 id={`${uid}-review`} className="mb-6 font-display text-2xl">
                    Review your order
                  </h2>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-2xl bg-card p-5 text-sm">
                      <div className="flex items-center justify-between">
                        <h3 className="eyebrow">Ship to</h3>
                        <button
                          type="button"
                          onClick={() => setStep(0)}
                          className="text-xs text-gold-text underline-offset-4 hover:underline"
                        >
                          Edit
                        </button>
                      </div>
                      <p className="mt-3 leading-relaxed">
                        {v.fullName}
                        <br />
                        {v.address}
                        <br />
                        {v.city}, {v.province} {v.postalCode}
                        <br />
                        {v.phone}
                        {v.email ? ` · ${v.email}` : ""}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-card p-5 text-sm">
                      <div className="flex items-center justify-between">
                        <h3 className="eyebrow">Payment</h3>
                        <button
                          type="button"
                          onClick={() => setStep(1)}
                          className="text-xs text-gold-text underline-offset-4 hover:underline"
                        >
                          Edit
                        </button>
                      </div>
                      <p className="mt-3">{PAYMENT_LABEL[v.paymentMethod ?? "cod"]}</p>
                      {v.note && <p className="mt-2 text-muted-foreground">Note: {v.note}</p>}
                    </div>
                  </div>
                  <ul className="mt-6 divide-y rounded-2xl border">
                    {(quote?.lines ?? []).map((l) => (
                      <li key={l.variantId} className="flex items-center gap-4 p-4 text-sm">
                        <Image src={l.image} alt="" width={56} height={56} className="size-14 rounded-xl" />
                        <span className="flex-1">
                          <span className="block font-medium">{l.name}</span>
                          <span className="text-muted-foreground">
                            {l.color} · EU {l.size} · Qty {l.quantity}
                          </span>
                          {l.problem && (
                            <span className="block text-xs text-sale">
                              {l.problem === "unavailable"
                                ? "No longer available"
                                : l.problem === "out_of_stock"
                                  ? "Sold out"
                                  : `Only ${l.stock} left`}
                            </span>
                          )}
                        </span>
                        <span className="font-medium tabular-nums">{formatPrice(l.lineTotal)}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </motion.div>
          </AnimatePresence>

          {step === steps.length - 1 && problemLine && (
            <p className="mt-6 text-sm text-sale" role="alert">
              Some items can’t be ordered as they are.{" "}
              <Link href="/cart" className="underline underline-offset-4">
                Update your bag
              </Link>{" "}
              to continue.
            </p>
          )}
          {step === steps.length - 1 && !problemLine && quote?.couponError && (
            <p className="mt-6 text-sm text-sale" role="alert">
              {quote.couponError} Remove the code to continue.
            </p>
          )}

          <div className="mt-10 flex items-center justify-between gap-3">
            {step > 0 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep((s) => s - 1)}
                className="h-12 rounded-full px-7"
              >
                Back
              </Button>
            ) : (
              <Link
                href="/cart"
                className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                Back to bag
              </Link>
            )}
            {/* Distinct keys: reusing one <button> while its type flips to "submit" would let the
                "Continue" click itself submit the order. */}
            {step < steps.length - 1 ? (
              <Button
                key="continue"
                type="button"
                onClick={next}
                className="h-12 rounded-full px-9 tracking-[0.18em] uppercase"
              >
                Continue
              </Button>
            ) : (
              <Button
                key="place-order"
                type="submit"
                disabled={placing || blocked}
                className="h-12 rounded-full px-9 tracking-[0.18em] uppercase"
              >
                {placing ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden /> Placing order…
                  </>
                ) : (
                  <>Place order{quote ? ` · ${formatPrice(quote.total)}` : ""}</>
                )}
              </Button>
            )}
          </div>
        </form>
      </div>

      <div className="lg:sticky lg:top-28 lg:self-start">
        <OrderSummary quote={quote} stale={stale} />
      </div>
    </div>
  );
}
