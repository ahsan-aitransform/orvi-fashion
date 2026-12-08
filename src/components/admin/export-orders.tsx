"use client";

import { useId, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ORDER_FLOW, STATUS_LABEL } from "@/lib/orders";

const pkToday = () => new Date(Date.now() + 5 * 3600_000).toISOString().slice(0, 10);
const pkDaysAgo = (n: number) => new Date(Date.now() + 5 * 3600_000 - n * 86400_000).toISOString().slice(0, 10);

/** Orders → CSV for a date range and status (opens in Excel / Google Sheets). */
export function ExportOrdersButton() {
  const uid = useId();
  const [from, setFrom] = useState(pkDaysAgo(29));
  const [to, setTo] = useState(pkToday());
  const [status, setStatus] = useState("all");
  const href = `/api/admin/export/orders?${new URLSearchParams({ from, to, ...(status !== "all" && { status }) })}`;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="rounded-full">
          <Download className="size-4" aria-hidden /> Export CSV
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Export orders</DialogTitle>
          <DialogDescription>
            A spreadsheet (CSV) with one row per order: customer, items, totals and courier.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor={`${uid}-from`}>From</Label>
              <Input
                id={`${uid}-from`}
                type="date"
                value={from}
                max={to}
                onChange={(e) => setFrom(e.target.value)}
                className="mt-1.5"
              />
            </div>
            <div>
              <Label htmlFor={`${uid}-to`}>To</Label>
              <Input
                id={`${uid}-to`}
                type="date"
                value={to}
                min={from}
                onChange={(e) => setTo(e.target.value)}
                className="mt-1.5"
              />
            </div>
          </div>
          <div>
            <Label htmlFor={`${uid}-status`}>Status</Label>
            <select
              id={`${uid}-status`}
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-md border bg-background px-3 text-sm"
            >
              <option value="all">All statuses</option>
              <option value="open">To do (not finished)</option>
              {[...ORDER_FLOW, "cancelled" as const, "returned" as const].map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </div>
          <Button asChild className="rounded-full">
            <a href={href} download>
              <Download className="size-4" aria-hidden /> Download
            </a>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
