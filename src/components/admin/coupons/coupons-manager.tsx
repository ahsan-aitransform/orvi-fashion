"use client";

import { useId, useState, useTransition } from "react";
import { Loader2, MoreHorizontal, Pencil, Plus, Power, TicketPercent, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { toPkDay } from "@/lib/validation/coupon";
import { deleteCoupon, saveCoupon, setCouponActive } from "@/server/actions/coupons";
import type { AdminCoupon } from "@/server/queries/admin-coupons";

function couponState(c: AdminCoupon, now = new Date()) {
  if (!c.isActive) return { label: "Off", tone: "bg-muted text-muted-foreground" };
  if (c.expiresAt && new Date(c.expiresAt) <= now) return { label: "Expired", tone: "bg-muted text-muted-foreground" };
  if (c.usageLimit !== null && c.usedCount >= c.usageLimit)
    return { label: "Used up", tone: "bg-muted text-muted-foreground" };
  if (c.startsAt && new Date(c.startsAt) > now) return { label: "Scheduled", tone: "bg-gold/20 text-gold-text" };
  return { label: "Live", tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" };
}

function describe(c: AdminCoupon) {
  const off = c.type === "percent" ? `${c.value}% off` : `${formatPrice(c.value)} off`;
  const parts = [off];
  if (c.type === "percent" && c.maxDiscount) parts.push(`up to ${formatPrice(c.maxDiscount)}`);
  if (c.minOrder) parts.push(`orders over ${formatPrice(c.minOrder)}`);
  return parts.join(" · ");
}

export function CouponsManager({ coupons }: { coupons: AdminCoupon[] }) {
  const [editing, setEditing] = useState<AdminCoupon | "new" | null>(null);
  const [pending, start] = useTransition();

  function run(label: string, fn: () => Promise<{ ok: boolean; error?: string }>) {
    start(async () => {
      const r = await fn();
      if (r.ok) toast.success(label);
      else toast.error(r.error ?? "Something went wrong.");
    });
  }

  return (
    <>
      <div className="mb-4 flex justify-end">
        <Button className="rounded-full" onClick={() => setEditing("new")}>
          <Plus className="size-4" aria-hidden /> New coupon
        </Button>
      </div>
      <div className="overflow-x-auto rounded-2xl bg-card shadow-soft ring-1 ring-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-5">Code</TableHead>
              <TableHead>Discount</TableHead>
              <TableHead className="hidden md:table-cell">Dates</TableHead>
              <TableHead className="text-right">Used</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Discount given</TableHead>
              <TableHead className="w-12 pr-5">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {coupons.map((c) => {
              const state = couponState(c);
              return (
                <TableRow key={c.id}>
                  <TableCell className="pl-5">
                    <span className="flex items-center gap-2">
                      <span className="font-mono font-semibold tracking-wider">{c.code}</span>
                      <span
                        className={cn("rounded-full px-2 py-0.5 text-[0.65rem] font-semibold uppercase", state.tone)}
                      >
                        {state.label}
                      </span>
                    </span>
                    {c.description && <span className="block text-xs text-muted-foreground">{c.description}</span>}
                  </TableCell>
                  <TableCell className="text-sm">{describe(c)}</TableCell>
                  <TableCell className="hidden text-sm text-muted-foreground md:table-cell">
                    {c.startsAt || c.expiresAt
                      ? `${c.startsAt ? formatDate(c.startsAt) : "Now"} – ${c.expiresAt ? formatDate(c.expiresAt) : "no end"}`
                      : "Always"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {c.usedCount}
                    {c.usageLimit !== null && <span className="text-muted-foreground"> / {c.usageLimit}</span>}
                  </TableCell>
                  <TableCell className="hidden text-right tabular-nums sm:table-cell">
                    {formatPrice(c.discountGiven)}
                    <span className="block text-xs text-muted-foreground">
                      {c.orders} {c.orders === 1 ? "order" : "orders"}
                    </span>
                  </TableCell>
                  <TableCell className="pr-5">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" aria-label={`Actions for ${c.code}`} disabled={pending}>
                          <MoreHorizontal className="size-4" aria-hidden />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => setEditing(c)}>
                          <Pencil className="size-4" aria-hidden /> Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() =>
                            run(c.isActive ? `${c.code} switched off.` : `${c.code} switched on.`, () =>
                              setCouponActive({ id: c.id, active: !c.isActive }),
                            )
                          }
                        >
                          <Power className="size-4" aria-hidden /> {c.isActive ? "Switch off" : "Switch on"}
                        </DropdownMenuItem>
                        {c.usedCount === 0 && (
                          <DropdownMenuItem
                            variant="destructive"
                            onSelect={() => {
                              if (confirm(`Delete coupon ${c.code}?`))
                                run(`${c.code} deleted.`, () => deleteCoupon({ id: c.id }));
                            }}
                          >
                            <Trash2 className="size-4" aria-hidden /> Delete
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        {coupons.length === 0 && (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <TicketPercent className="size-8 text-gold-text" aria-hidden />
            <p className="font-medium">No coupons yet</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              Create a code like EID25 for customers to use at checkout.
            </p>
          </div>
        )}
      </div>

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing === "new" ? "New coupon" : `Edit ${editing?.code ?? ""}`}</DialogTitle>
            <DialogDescription>Customers type the code at checkout. Changes apply straight away.</DialogDescription>
          </DialogHeader>
          {editing !== null && (
            <CouponForm
              key={editing === "new" ? "new" : editing.id}
              coupon={editing === "new" ? null : editing}
              onDone={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function CouponForm({ coupon: c, onDone }: { coupon: AdminCoupon | null; onDone: () => void }) {
  const uid = useId();
  const [type, setType] = useState<"percent" | "fixed">(c?.type ?? "percent");
  const [active, setActive] = useState(c?.isActive ?? true);
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const err = (k: string) => errors[k]?.[0] && <p className="mt-1.5 text-xs text-sale">{errors[k]![0]}</p>;
  const field = (k: string, label: string, input: React.ReactNode, hint?: string) => (
    <div>
      <Label htmlFor={`${uid}-${k}`}>{label}</Label>
      <div className="mt-1.5">{input}</div>
      {hint && !errors[k] && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      {err(k)}
    </div>
  );
  const rs = (paisa: number | null | undefined) => (paisa ? String(paisa / 100) : "");

  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const get = (k: string) => String(fd.get(k) ?? "");
        start(async () => {
          const r = await saveCoupon({
            id: c?.id,
            code: get("code"),
            description: get("description"),
            type,
            value: get("value") as unknown as number,
            minOrder: get("minOrder") as unknown as number,
            maxDiscount: get("maxDiscount") as unknown as number,
            startsOn: get("startsOn"),
            expiresOn: get("expiresOn"),
            usageLimit: get("usageLimit") as unknown as number,
            isActive: active,
          });
          if (!r.ok) {
            setErrors(r.fieldErrors ?? {});
            setError(r.fieldErrors ? null : r.error);
            return;
          }
          toast.success(c ? `${r.data.code} saved.` : `${r.data.code} created.`);
          onDone();
        });
      }}
    >
      {field(
        "code",
        "Code",
        <Input id={`${uid}-code`} name="code" defaultValue={c?.code} className="font-mono uppercase" maxLength={20} />,
        "Letters, numbers and dashes. Customers can type it in any case.",
      )}
      {field(
        "description",
        "Note (optional, staff only)",
        <Input id={`${uid}-description`} name="description" defaultValue={c?.description ?? ""} maxLength={120} />,
      )}
      <fieldset>
        <legend className="text-sm font-medium">Discount type</legend>
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          {(["percent", "fixed"] as const).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={type === t}
              onClick={() => setType(t)}
              className={cn(
                "h-10 rounded-xl border text-sm transition-colors",
                type === t ? "border-primary bg-primary text-primary-foreground" : "hover:border-foreground",
              )}
            >
              {t === "percent" ? "Percent (%)" : "Fixed amount (Rs)"}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        {field(
          "value",
          type === "percent" ? "Percent off" : "Rupees off",
          <Input
            id={`${uid}-value`}
            name="value"
            inputMode="numeric"
            defaultValue={c ? (c.type === "percent" ? String(c.value) : rs(c.value)) : ""}
          />,
        )}
        {type === "percent" &&
          field(
            "maxDiscount",
            "Max discount (Rs)",
            <Input
              id={`${uid}-maxDiscount`}
              name="maxDiscount"
              inputMode="numeric"
              defaultValue={rs(c?.maxDiscount)}
            />,
            "Optional cap",
          )}
      </div>
      {field(
        "minOrder",
        "Minimum order (Rs)",
        <Input id={`${uid}-minOrder`} name="minOrder" inputMode="numeric" defaultValue={rs(c?.minOrder)} />,
        "Optional. Subtotal before delivery.",
      )}
      <div className="grid grid-cols-2 gap-3">
        {field(
          "startsOn",
          "Starts",
          <Input id={`${uid}-startsOn`} name="startsOn" type="date" defaultValue={toPkDay(c?.startsAt ?? null)} />,
          "Optional",
        )}
        {field(
          "expiresOn",
          "Ends (last day)",
          <Input id={`${uid}-expiresOn`} name="expiresOn" type="date" defaultValue={toPkDay(c?.expiresAt ?? null)} />,
          "Optional",
        )}
      </div>
      {field(
        "usageLimit",
        "Total uses allowed",
        <Input id={`${uid}-usageLimit`} name="usageLimit" inputMode="numeric" defaultValue={c?.usageLimit ?? ""} />,
        c ? `Used ${c.usedCount} times so far. Empty = unlimited.` : "Empty = unlimited.",
      )}
      <label className="flex items-center gap-2 text-sm">
        <Checkbox checked={active} onCheckedChange={(v) => setActive(!!v)} /> Switched on
      </label>
      {error && (
        <p role="alert" className="text-sm text-sale">
          {error}
        </p>
      )}
      <Button type="submit" className="rounded-full" disabled={pending}>
        {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} {c ? "Save coupon" : "Create coupon"}
      </Button>
    </form>
  );
}
