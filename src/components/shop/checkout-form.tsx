"use client";

import Image from "next/image";
import Link from "next/link";
import { useId, useLayoutEffect, useState } from "react";
import { Controller, useForm, useWatch, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AnimatePresence, motion } from "motion/react";
import { Banknote, Check, CreditCard, Lock, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { OrderSummary } from "@/components/product/order-summary";
import { EmptyState } from "./empty-state";
import { cartTotals, useCart } from "@/lib/store";
import { formatPrice } from "@/lib/format";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";
import { useHydrated } from "@/hooks/use-hydrated";

// UI-only checkout: validation is real, payment is not processed.
const schema = z
  .object({
    fullName: z.string().trim().min(2, "Please enter your full name."),
    email: z.email("Please enter a valid email."),
    phone: z
      .string()
      .trim()
      .regex(/^(\+92|0)3\d{2}[\s-]?\d{7}$/, "Use a Pakistani mobile number, e.g. 0300 1234567."),
    address: z.string().trim().min(6, "Please enter your street address."),
    city: z.string().trim().min(2, "Please enter your city."),
    postalCode: z
      .string()
      .trim()
      .regex(/^\d{5}$/, "Postal code is 5 digits.")
      .or(z.literal("")),
    method: z.enum(["cod", "card"]),
    cardName: z.string().trim(),
    cardNumber: z.string().transform((n) => n.replace(/\s/g, "")),
    expiry: z.string().trim(),
    cvc: z.string().trim(),
  })
  .superRefine((v, ctx) => {
    if (v.method !== "card") return;
    if (v.cardName.length < 2) ctx.addIssue({ code: "custom", path: ["cardName"], message: "Name as shown on card." });
    if (!/^\d{16}$/.test(v.cardNumber))
      ctx.addIssue({ code: "custom", path: ["cardNumber"], message: "Card number is 16 digits." });
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(v.expiry))
      ctx.addIssue({ code: "custom", path: ["expiry"], message: "Use MM/YY." });
    if (!/^\d{3,4}$/.test(v.cvc)) ctx.addIssue({ code: "custom", path: ["cvc"], message: "3 or 4 digits." });
  });

type FormValues = z.input<typeof schema>;

/** Demo order reference (generated in the submit handler, never during render). */
const newOrderNumber = () => `ORV-${Date.now().toString().slice(-6)}`;

const steps: { title: string; fields: FieldPath<FormValues>[] }[] = [
  { title: "Shipping", fields: ["fullName", "email", "phone", "address", "city", "postalCode"] },
  { title: "Payment", fields: ["method", "cardName", "cardNumber", "expiry", "cvc"] },
  { title: "Review", fields: [] },
];

export function CheckoutForm() {
  const hydrated = useHydrated();
  const items = useCart((s) => s.items);
  const promoCode = useCart((s) => s.promoCode);
  const clear = useCart((s) => s.clear);
  const [step, setStep] = useState(0);
  const [orderNo, setOrderNo] = useState<string | null>(null);
  const uid = useId();

  // Each visit is a fresh checkout: reset the confirmation when the page is hidden by navigation.
  useLayoutEffect(
    () => () => {
      setOrderNo(null);
      setStep(0);
    },
    [],
  );

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      address: "",
      city: "Multan",
      postalCode: "",
      method: "cod",
      cardName: "",
      cardNumber: "",
      expiry: "",
      cvc: "",
    },
  });
  const { register, handleSubmit, trigger, control, formState } = form;
  const { errors } = formState;
  const v = useWatch({ control });
  const method = v.method;

  async function next() {
    const ok = await trigger(steps[step].fields, { shouldFocus: true });
    if (ok) {
      setStep((s) => s + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  const onSubmit = handleSubmit(() => {
    setOrderNo(newOrderNumber());
    clear();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  if (!hydrated) return <Skeleton className="h-[32rem] rounded-[2rem] bg-card" />;

  if (orderNo) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center py-12 text-center">
        <motion.div
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 200, damping: 16 }}
          className="grid size-20 place-items-center rounded-full bg-gold text-navy shadow-gold"
        >
          <Check className="size-9" aria-hidden />
        </motion.div>
        <h2 className="display-md mt-8">Thank You</h2>
        <p className="subhead mt-3 text-muted-foreground">Your order {orderNo} has been placed.</p>
        <p className="mt-4 text-sm text-muted-foreground">
          This is a demo checkout. No payment was taken and no order was sent.
        </p>
        <Button asChild className="mt-8 h-12 rounded-full px-8 tracking-[0.18em] uppercase">
          <Link href="/shop">Continue shopping</Link>
        </Button>
      </div>
    );
  }

  if (items.length === 0) {
    return <EmptyState icon={ShoppingBag} title="Nothing to check out" text="Add a pair or two to your bag first." />;
  }

  const t = cartTotals(items, promoCode, site.freeShippingThreshold, site.shippingFee);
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
                    <Label htmlFor={`${uid}-email`}>Email</Label>
                    <Input
                      {...register("email")}
                      {...field("email")}
                      type="email"
                      autoComplete="email"
                      className={cn(inputCls, "mt-2")}
                    />
                    {err("email")}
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
                  <div className="sm:col-span-2">
                    <Label htmlFor={`${uid}-address`}>Street address</Label>
                    <Input
                      {...register("address")}
                      {...field("address")}
                      autoComplete="street-address"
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
                    <Label htmlFor={`${uid}-postalCode`}>
                      Postal code <span className="font-normal text-muted-foreground">(optional)</span>
                    </Label>
                    <Input
                      {...register("postalCode")}
                      {...field("postalCode")}
                      inputMode="numeric"
                      autoComplete="postal-code"
                      className={cn(inputCls, "mt-2")}
                    />
                    {err("postalCode")}
                  </div>
                </fieldset>
              )}

              {step === 1 && (
                <fieldset>
                  <legend className="mb-6 font-display text-2xl">Payment</legend>
                  <Controller
                    control={control}
                    name="method"
                    render={({ field: f }) => (
                      <RadioGroup
                        value={f.value}
                        onValueChange={f.onChange}
                        className="grid gap-3 sm:grid-cols-2"
                        aria-label="Payment method"
                      >
                        {[
                          { value: "cod", label: "Cash on delivery", icon: Banknote },
                          { value: "card", label: "Credit / debit card", icon: CreditCard },
                        ].map((o) => (
                          <Label
                            key={o.value}
                            htmlFor={`${uid}-m-${o.value}`}
                            className={cn(
                              "flex cursor-pointer items-center gap-3 rounded-2xl border bg-background p-5 transition-colors",
                              f.value === o.value && "border-primary shadow-soft",
                            )}
                          >
                            <RadioGroupItem id={`${uid}-m-${o.value}`} value={o.value} />
                            <o.icon className="size-5 text-gold-text" aria-hidden />
                            {o.label}
                          </Label>
                        ))}
                      </RadioGroup>
                    )}
                  />
                  {method === "card" ? (
                    <div className="mt-6 grid gap-5 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <Label htmlFor={`${uid}-cardName`}>Name on card</Label>
                        <Input
                          {...register("cardName")}
                          {...field("cardName")}
                          autoComplete="cc-name"
                          className={cn(inputCls, "mt-2")}
                        />
                        {err("cardName")}
                      </div>
                      <div className="sm:col-span-2">
                        <Label htmlFor={`${uid}-cardNumber`}>Card number</Label>
                        <Input
                          {...register("cardNumber")}
                          {...field("cardNumber")}
                          inputMode="numeric"
                          autoComplete="cc-number"
                          placeholder="1234 5678 9012 3456"
                          className={cn(inputCls, "mt-2")}
                        />
                        {err("cardNumber")}
                      </div>
                      <div>
                        <Label htmlFor={`${uid}-expiry`}>Expiry</Label>
                        <Input
                          {...register("expiry")}
                          {...field("expiry")}
                          autoComplete="cc-exp"
                          placeholder="MM/YY"
                          className={cn(inputCls, "mt-2")}
                        />
                        {err("expiry")}
                      </div>
                      <div>
                        <Label htmlFor={`${uid}-cvc`}>CVC</Label>
                        <Input
                          {...register("cvc")}
                          {...field("cvc")}
                          inputMode="numeric"
                          autoComplete="cc-csc"
                          className={cn(inputCls, "mt-2")}
                        />
                        {err("cvc")}
                      </div>
                      <p className="flex items-center gap-2 text-xs text-muted-foreground sm:col-span-2">
                        <Lock className="size-3.5" aria-hidden /> Demo only: card details are validated in your browser
                        and never sent.
                      </p>
                    </div>
                  ) : (
                    <p className="mt-6 rounded-2xl bg-card p-5 text-sm text-muted-foreground">
                      Pay in cash when your order arrives. Please keep the exact amount ready.
                    </p>
                  )}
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
                        {v.address}, {v.city} {v.postalCode}
                        <br />
                        {v.phone} · {v.email}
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
                      <p className="mt-3">
                        {v.method === "cod"
                          ? "Cash on delivery"
                          : `Card ending ${String(v.cardNumber).replace(/\s/g, "").slice(-4)}`}
                      </p>
                    </div>
                  </div>
                  <ul className="mt-6 divide-y rounded-2xl border">
                    {items.map((i) => (
                      <li key={i.lineId} className="flex items-center gap-4 p-4 text-sm">
                        <Image src={i.image} alt="" width={56} height={56} className="size-14 rounded-xl" />
                        <span className="flex-1">
                          <span className="block font-medium">{i.name}</span>
                          <span className="text-muted-foreground">
                            {i.color} · EU {i.size} · Qty {i.quantity}
                          </span>
                        </span>
                        <span className="font-medium tabular-nums">{formatPrice(i.price * i.quantity)}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </motion.div>
          </AnimatePresence>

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
                disabled={formState.isSubmitting}
                className="h-12 rounded-full px-9 tracking-[0.18em] uppercase"
              >
                Place order · {formatPrice(t.total)}
              </Button>
            )}
          </div>
        </form>
      </div>

      <div className="lg:sticky lg:top-28 lg:self-start">
        <OrderSummary items={items} />
      </div>
    </div>
  );
}
