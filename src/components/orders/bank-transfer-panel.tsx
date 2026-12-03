"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Clock, Landmark, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";
import { RECEIPT_MAX_BYTES, RECEIPT_TYPES, type PaymentStatus } from "@/lib/orders";
import { cn } from "@/lib/utils";
import { uploadPaymentReceipt } from "@/server/actions/checkout";
import type { BankDetails } from "@/server/queries/orders";

/** Bank details plus the receipt upload, on the thank-you page and in the account order view. */
export function BankTransferPanel({
  orderNumber,
  token,
  total,
  bank,
  paymentStatus,
  hasReceipt,
  className,
}: {
  orderNumber: string;
  token: string | null;
  total: number;
  bank: BankDetails;
  paymentStatus: PaymentStatus;
  hasReceipt: boolean;
  className?: string;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [fileName, setFileName] = useState<string | null>(null);
  const [status, setStatus] = useState(paymentStatus);

  function upload(file: File) {
    if (!RECEIPT_TYPES.includes(file.type)) return toast.error("Upload a JPG, PNG, WEBP or HEIC image.");
    if (file.size > RECEIPT_MAX_BYTES) return toast.error("The image must be 5 MB or smaller.");
    setFileName(file.name);
    const fd = new FormData();
    fd.set("orderNumber", orderNumber);
    if (token) fd.set("token", token);
    fd.set("file", file);
    start(async () => {
      const r = await uploadPaymentReceipt(fd);
      if (!r.ok) {
        toast.error(r.error);
        setFileName(null);
        return;
      }
      setStatus(r.data.paymentStatus);
      toast.success("Receipt received. We’ll confirm your order once it’s verified.");
      router.refresh();
    });
  }

  const details =
    bank &&
    [
      ["Bank", bank.name],
      ["Account title", bank.title],
      ["Account number", bank.account],
      ["IBAN", bank.iban],
    ].filter((r): r is [string, string] => !!r[1]);

  return (
    <section aria-labelledby="bank-title" className={cn("rounded-[2rem] bg-navy p-6 text-ivory sm:p-8", className)}>
      <h2 id="bank-title" className="flex items-center gap-3 font-display text-xl">
        <Landmark className="size-5 text-gold" aria-hidden /> Pay by bank transfer
      </h2>
      <div className="mt-6 grid gap-8 md:grid-cols-2">
        <dl className="grid gap-3 text-sm">
          {details && details.length > 0 ? (
            details.map(([k, val]) => (
              <div key={k}>
                <dt className="text-xs tracking-[0.14em] text-ivory/60 uppercase">{k}</dt>
                <dd className="mt-0.5 font-medium select-all">{val}</dd>
              </div>
            ))
          ) : (
            <p className="text-ivory/75">Our bank details will be shared on WhatsApp when we call to confirm.</p>
          )}
          <div>
            <dt className="text-xs tracking-[0.14em] text-ivory/60 uppercase">Amount</dt>
            <dd className="mt-0.5 font-medium">{formatPrice(total)}</dd>
          </div>
          <div>
            <dt className="text-xs tracking-[0.14em] text-ivory/60 uppercase">Reference</dt>
            <dd className="mt-0.5 font-medium select-all">{orderNumber}</dd>
          </div>
        </dl>

        <div className="rounded-2xl bg-navy-raised p-5">
          {status === "awaiting_verification" || (hasReceipt && status !== "unpaid") ? (
            <p className="flex items-start gap-3 text-sm">
              <Clock className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />
              Receipt received. We’ll verify the payment and confirm your order. You can upload a clearer image if
              needed.
            </p>
          ) : status === "paid" ? (
            <p className="text-sm">Payment verified. Thank you!</p>
          ) : (
            <p className="text-sm text-ivory/80">
              After transferring, upload a screenshot of the receipt so we can match your payment.
            </p>
          )}
          {status !== "paid" && (
            <>
              <input
                ref={input}
                type="file"
                accept={RECEIPT_TYPES.join(",")}
                className="sr-only"
                id="receipt-file"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) upload(f);
                }}
              />
              <Button
                type="button"
                disabled={pending}
                onClick={() => input.current?.click()}
                className="mt-4 h-11 rounded-full bg-gold px-6 text-navy hover:bg-gold/90"
              >
                {pending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Upload className="size-4" aria-hidden />
                )}
                {pending ? `Uploading ${fileName ?? ""}…` : status === "unpaid" ? "Upload receipt" : "Upload again"}
              </Button>
              <p className="mt-2 text-xs text-ivory/60">JPG, PNG, WEBP or HEIC, up to 5 MB.</p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
