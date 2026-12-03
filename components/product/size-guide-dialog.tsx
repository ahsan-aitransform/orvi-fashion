"use client";

import { useLayoutEffect, useState } from "react";
import { Ruler } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const adult = [
  { eu: 36, uk: 3.5, cm: 22.8 },
  { eu: 37, uk: 4, cm: 23.5 },
  { eu: 38, uk: 5, cm: 24.1 },
  { eu: 39, uk: 6, cm: 24.8 },
  { eu: 40, uk: 6.5, cm: 25.4 },
  { eu: 41, uk: 7.5, cm: 26.0 },
  { eu: 42, uk: 8, cm: 26.7 },
  { eu: 43, uk: 9, cm: 27.3 },
  { eu: 44, uk: 9.5, cm: 27.9 },
  { eu: 45, uk: 10.5, cm: 28.6 },
  { eu: 46, uk: 11, cm: 29.2 },
];
const kids = [28, 29, 30, 31, 32, 33, 34, 35].map((eu) => ({ eu, cm: +(eu * 0.667 - 1.6).toFixed(1) }));

export function SizeGuideDialog({ isKids }: { isKids?: boolean }) {
  const [open, setOpen] = useState(false);
  // Close when the page is hidden by client navigation (Next.js keeps visited pages mounted).
  useLayoutEffect(() => () => setOpen(false), []);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          <Ruler className="size-4" aria-hidden /> Size guide
        </button>
      </DialogTrigger>
      <DialogContent className="rounded-3xl sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-medium">Size Guide</DialogTitle>
          <DialogDescription>
            Measure your foot from heel to longest toe while standing, then pick the size that matches. Between sizes?
            Go up. Conversions are approximate.
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-[60vh] overflow-auto rounded-2xl border">
          <table className="w-full text-sm">
            <caption className="sr-only">{isKids ? "Kids" : "Adult"} size conversion</caption>
            <thead className="sticky top-0 bg-card">
              <tr>
                <th scope="col" className="px-4 py-3 text-left font-semibold">
                  EU
                </th>
                {!isKids && (
                  <th scope="col" className="px-4 py-3 text-left font-semibold">
                    UK
                  </th>
                )}
                <th scope="col" className="px-4 py-3 text-left font-semibold">
                  Foot (cm)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y tabular-nums">
              {isKids
                ? kids.map((r) => (
                    <tr key={r.eu}>
                      <td className="px-4 py-2.5 font-medium">{r.eu}</td>
                      <td className="px-4 py-2.5">{r.cm}</td>
                    </tr>
                  ))
                : adult.map((r) => (
                    <tr key={r.eu}>
                      <td className="px-4 py-2.5 font-medium">{r.eu}</td>
                      <td className="px-4 py-2.5">{r.uk}</td>
                      <td className="px-4 py-2.5">{r.cm}</td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      </DialogContent>
    </Dialog>
  );
}
