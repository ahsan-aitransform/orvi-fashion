"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Loader2, Search } from "lucide-react";
import { FormField, goldButton } from "@/components/auth/form-field";
import { trackSchema } from "@/lib/validation/track";
import { trackOrder } from "@/server/actions/track";

type Input = z.input<typeof trackSchema>;
type Output = z.output<typeof trackSchema>;

export function TrackForm({ defaultOrder = "" }: { defaultOrder?: string }) {
  const router = useRouter();
  const { register, handleSubmit, getValues, formState, setError } = useForm<Input, unknown, Output>({
    resolver: zodResolver(trackSchema),
    mode: "onTouched",
    defaultValues: { orderNumber: defaultOrder, phone: "" },
  });
  const { errors, isSubmitting } = formState;

  const onSubmit = handleSubmit(async () => {
    const r = await trackOrder(getValues());
    if (!r.ok) {
      setError("root", { message: r.error });
      return;
    }
    router.push(r.data.href);
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5">
      <FormField
        label="Order number"
        placeholder="ORV-10001"
        autoComplete="off"
        autoCapitalize="characters"
        hint="It’s in your confirmation email and on the thank-you page."
        error={errors.orderNumber?.message}
        {...register("orderNumber")}
      />
      <FormField
        label="Mobile number"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="0300 1234567"
        hint="The number you gave at checkout."
        error={errors.phone?.message}
        {...register("phone")}
      />
      {errors.root && (
        <p role="alert" className="rounded-xl bg-sale/10 px-4 py-3 text-sm text-sale">
          {errors.root.message}
        </p>
      )}
      <button type="submit" disabled={isSubmitting} className={goldButton}>
        {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Search className="size-4" aria-hidden />}
        Track order
      </button>
    </form>
  );
}
