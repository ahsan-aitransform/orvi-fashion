"use client";

import { useId, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { toast } from "sonner";
import { Loader2, MapPin, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PROVINCES } from "@/lib/orders";
import { formatPkPhone } from "@/lib/phone";
import { addressSchema } from "@/lib/validation/checkout";
import { cn } from "@/lib/utils";
import { deleteAddress, saveAddress, setDefaultAddress } from "@/server/actions/addresses";
import type { SavedAddress } from "@/server/queries/addresses";

type Values = z.input<typeof addressSchema>;
type Output = z.output<typeof addressSchema>;

const empty: Values = {
  label: "Home",
  fullName: "",
  phone: "",
  address: "",
  city: "",
  province: "" as Values["province"],
  postalCode: "",
  isDefault: false,
};

export function AddressBook({ addresses }: { addresses: SavedAddress[] }) {
  const [editing, setEditing] = useState<SavedAddress | "new" | null>(null);
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, success: string) =>
    start(async () => {
      const r = await fn();
      if (r.ok) toast.success(success);
      else toast.error(r.error ?? "Something went wrong.");
    });

  return (
    <div className="max-w-4xl">
      <div className="grid gap-4 sm:grid-cols-2">
        {addresses.map((a) => (
          <article
            key={a.id}
            className={cn("rounded-[1.5rem] bg-card p-6 ring-1 ring-border", a.isDefault && "ring-gold")}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-medium">{a.label}</h2>
              {a.isDefault && (
                <span className="rounded-full bg-gold-soft/40 px-2.5 py-0.5 text-[0.65rem] font-semibold tracking-[0.14em] text-gold-text uppercase">
                  Default
                </span>
              )}
            </div>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {a.fullName}
              <br />
              {a.address}
              <br />
              {a.city}
              {a.province ? `, ${a.province}` : ""} {a.postalCode}
              <br />
              {formatPkPhone(a.phone)}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="outline" size="sm" className="rounded-full" onClick={() => setEditing(a)}>
                <Pencil className="size-3.5" aria-hidden /> Edit
              </Button>
              {!a.isDefault && (
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-full"
                  disabled={pending}
                  onClick={() => run(() => setDefaultAddress({ id: a.id }), "Default address updated.")}
                >
                  <Star className="size-3.5" aria-hidden /> Make default
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                className="rounded-full text-sale hover:text-sale"
                disabled={pending}
                onClick={() => {
                  if (confirm(`Delete the address “${a.label}”?`)) {
                    run(() => deleteAddress({ id: a.id }), "Address deleted.");
                  }
                }}
              >
                <Trash2 className="size-3.5" aria-hidden /> Delete
              </Button>
            </div>
          </article>
        ))}
        <button
          type="button"
          onClick={() => setEditing("new")}
          className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-[1.5rem] border border-dashed p-6 text-sm text-muted-foreground transition-colors hover:border-gold hover:text-foreground"
        >
          {addresses.length === 0 ? <MapPin className="size-6" aria-hidden /> : <Plus className="size-6" aria-hidden />}
          {addresses.length === 0 ? "No saved addresses yet. Add one for faster checkout." : "Add an address"}
        </button>
      </div>

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing === "new" ? "Add an address" : "Edit address"}</DialogTitle>
            <DialogDescription>Used to fill in your details at checkout.</DialogDescription>
          </DialogHeader>
          {editing !== null && (
            <AddressForm
              key={editing === "new" ? "new" : editing.id}
              initial={editing === "new" ? null : editing}
              onDone={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AddressForm({ initial, onDone }: { initial: SavedAddress | null; onDone: () => void }) {
  const uid = useId();
  const form = useForm<Values, unknown, Output>({
    resolver: zodResolver(addressSchema),
    mode: "onTouched",
    defaultValues: initial
      ? {
          label: initial.label,
          fullName: initial.fullName,
          phone: formatPkPhone(initial.phone),
          address: initial.address,
          city: initial.city,
          province: (initial.province ?? "") as Values["province"],
          postalCode: initial.postalCode ?? "",
          isDefault: initial.isDefault,
        }
      : empty,
  });
  const { register, handleSubmit, control, formState, getValues } = form;
  const { errors, isSubmitting } = formState;

  const onSubmit = handleSubmit(async () => {
    const r = await saveAddress({ ...getValues(), ...(initial && { id: initial.id }) });
    if (!r.ok) {
      toast.error(r.error);
      return;
    }
    toast.success(initial ? "Address updated." : "Address saved.");
    onDone();
  });

  const text = (name: Exclude<keyof Values, "province" | "isDefault">, label: string, extra = {}) => (
    <div>
      <Label htmlFor={`${uid}-${name}`}>{label}</Label>
      <Input
        id={`${uid}-${name}`}
        {...register(name)}
        aria-invalid={!!errors[name]}
        className="mt-2 h-11 rounded-xl bg-background"
        {...extra}
      />
      {errors[name] && <p className="mt-1.5 text-xs text-sale">{errors[name]?.message}</p>}
    </div>
  );

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {text("label", "Label", { placeholder: "Home, Office…" })}
        {text("fullName", "Full name", { autoComplete: "name" })}
      </div>
      {text("phone", "Mobile number", { type: "tel", autoComplete: "tel", placeholder: "0300 1234567" })}
      {text("address", "Address", { autoComplete: "street-address", placeholder: "House, street, area / sector" })}
      <div className="grid gap-4 sm:grid-cols-2">
        {text("city", "City", { autoComplete: "address-level2" })}
        <div>
          <Label htmlFor={`${uid}-province`}>Province</Label>
          <Controller
            control={control}
            name="province"
            render={({ field: f }) => (
              <Select value={f.value || undefined} onValueChange={f.onChange}>
                <SelectTrigger
                  id={`${uid}-province`}
                  aria-invalid={!!errors.province}
                  onBlur={f.onBlur}
                  className="mt-2 h-11 w-full rounded-xl bg-background data-[size=default]:h-11"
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
          {errors.province && <p className="mt-1.5 text-xs text-sale">{errors.province.message}</p>}
        </div>
      </div>
      {text("postalCode", "Postal code (optional)", { inputMode: "numeric", autoComplete: "postal-code" })}
      <Controller
        control={control}
        name="isDefault"
        render={({ field: f }) => (
          <Label className="flex cursor-pointer items-center gap-3 text-sm font-normal">
            <Checkbox checked={!!f.value} onCheckedChange={(c) => f.onChange(c === true)} />
            Use as my default address
          </Label>
        )}
      />
      <div className="mt-2 flex justify-end gap-2">
        <Button type="button" variant="outline" className="rounded-full" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting} className="rounded-full px-6">
          {isSubmitting && <Loader2 className="size-4 animate-spin" aria-hidden />}
          Save address
        </Button>
      </div>
    </form>
  );
}
