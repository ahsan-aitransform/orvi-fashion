"use client";

import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2, Send, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { COURIERS, COURIER_LABEL, nextStatuses, STATUS_LABEL, type Courier, type OrderStatus } from "@/lib/orders";
import { saveInternalNotes, saveOrderTracking, updateOrderStatus } from "@/server/actions/orders";

type Props = {
  order: {
    id: string;
    orderNumber: string;
    status: OrderStatus;
    courier: Courier | null;
    trackingNumber: string | null;
    internalNotes: string | null;
    hasEmail: boolean;
  };
  emailConfigured: boolean;
};

const card = "rounded-2xl bg-card p-5 shadow-soft ring-1 ring-border sm:p-6";
const title = "mb-4 text-xs font-semibold tracking-[0.2em] text-muted-foreground uppercase";

const ACTION_LABEL: Partial<Record<OrderStatus, string>> = {
  confirmed: "Confirm order",
  packed: "Mark as packed",
  shipped: "Mark as dispatched",
  out_for_delivery: "Mark out for delivery",
  delivered: "Mark as delivered",
  cancelled: "Cancel order",
  returned: "Mark as returned",
};

function emailToast(email: string | null) {
  if (email === "sent") toast.success("Customer emailed.");
  else if (email === "no_email")
    toast.info("No email on this order, so the customer wasn’t emailed. Send the tracking on WhatsApp.");
  else if (email === "not_configured")
    toast.warning("Email isn’t set up yet (SMTP settings in .env.local), so no email was sent.");
  else if (email === "failed")
    toast.error("The email couldn’t be sent. Check the SMTP settings (server log has the reason).");
}

export function OrderManage({ order, emailConfigured }: Props) {
  const uid = useId();
  const options = nextStatuses(order.status);
  const [status, setStatus] = useState<OrderStatus | "">(options[0] ?? "");
  const [courier, setCourier] = useState<Courier | "">(order.courier ?? "");
  const [trackingNumber, setTracking] = useState(order.trackingNumber ?? "");
  const [note, setNote] = useState("");
  const [notify, setNotify] = useState(true);
  const [notes, setNotes] = useState(order.internalNotes ?? "");
  const [pending, start] = useTransition();

  const needsTracking = status === "shipped";
  const emailsCustomer = status === "shipped" || status === "cancelled";
  const shippedAlready = ["shipped", "out_for_delivery", "delivered", "returned"].includes(order.status);

  function submitStatus() {
    if (!status) return;
    if (
      status === "cancelled" &&
      !confirm(`Cancel order ${order.orderNumber}? Pairs held in E-Footwear go back on sale.`)
    )
      return;
    start(async () => {
      const r = await updateOrderStatus({
        orderId: order.id,
        status,
        courier: courier || null,
        trackingNumber: trackingNumber || null,
        note: note || undefined,
        notifyCustomer: notify,
      });
      if (!r.ok) return void toast.error(r.error);
      toast.success(`Order is now ${STATUS_LABEL[r.data.status].toLowerCase()}.`);
      emailToast(r.data.email);
      setNote("");
      setStatus(nextStatuses(r.data.status)[0] ?? "");
    });
  }

  return (
    <>
      <section className={card}>
        <h2 className={title}>Update status</h2>
        {options.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            This order is {STATUS_LABEL[order.status].toLowerCase()}; no further changes.
          </p>
        ) : (
          <div className="grid gap-4">
            <div>
              <Label htmlFor={`${uid}-status`}>Move to</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as OrderStatus)}>
                <SelectTrigger id={`${uid}-status`} className="mt-2 w-full">
                  <SelectValue placeholder="Choose status" />
                </SelectTrigger>
                <SelectContent>
                  {options.map((s) => (
                    <SelectItem key={s} value={s}>
                      {STATUS_LABEL[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {order.status === "pending" && status && status !== "cancelled" && (
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Confirming holds the pairs in E-Footwear (main store first, else the store that has them).
                </p>
              )}
              {status === "delivered" && (
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Delivered posts the sale in E-Footwear, one invoice per store.
                </p>
              )}
            </div>

            {(needsTracking || (shippedAlready && status !== "returned")) && (
              <TrackingFields
                uid={uid}
                courier={courier}
                setCourier={setCourier}
                trackingNumber={trackingNumber}
                setTracking={setTracking}
              />
            )}

            <div>
              <Label htmlFor={`${uid}-note`}>
                Note{" "}
                <span className="font-normal text-muted-foreground">
                  (optional{emailsCustomer ? ", included in the email" : ""})
                </span>
              </Label>
              <Textarea
                id={`${uid}-note`}
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="mt-2"
              />
            </div>

            {emailsCustomer && (
              <Label className="flex cursor-pointer items-start gap-3 text-sm font-normal">
                <Checkbox className="mt-0.5" checked={notify} onCheckedChange={(c) => setNotify(c === true)} />
                <span>
                  Email the customer
                  <span className="block text-xs text-muted-foreground">
                    {!order.hasEmail
                      ? "No email on this order: send the tracking on WhatsApp instead."
                      : !emailConfigured
                        ? "Email isn’t set up yet (add the SMTP settings)."
                        : status === "shipped"
                          ? "Sends the courier and tracking number."
                          : "Lets them know the order was cancelled."}
                  </span>
                </span>
              </Label>
            )}

            <Button
              type="button"
              disabled={pending || !status || (needsTracking && (!courier || !trackingNumber.trim()))}
              variant={status === "cancelled" ? "destructive" : "default"}
              className="h-11 rounded-full"
              onClick={submitStatus}
            >
              {pending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                status === "shipped" && <Truck className="size-4" aria-hidden />
              )}
              {status ? ACTION_LABEL[status] : "Update"}
            </Button>
          </div>
        )}
      </section>

      {shippedAlready && order.status !== "returned" && (
        <TrackingEditor order={order} emailConfigured={emailConfigured} />
      )}

      <section className={card}>
        <h2 className={title}>Internal notes</h2>
        <Textarea
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Only staff see this"
          aria-label="Internal notes"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-3 rounded-full"
          disabled={pending || notes === (order.internalNotes ?? "")}
          onClick={() =>
            start(async () => {
              const r = await saveInternalNotes({ orderId: order.id, notes });
              if (r.ok) toast.success("Notes saved.");
              else toast.error(r.error);
            })
          }
        >
          Save notes
        </Button>
      </section>
    </>
  );
}

function TrackingFields({
  uid,
  courier,
  setCourier,
  trackingNumber,
  setTracking,
}: {
  uid: string;
  courier: Courier | "";
  setCourier: (c: Courier) => void;
  trackingNumber: string;
  setTracking: (t: string) => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
      <div>
        <Label htmlFor={`${uid}-courier`}>Courier</Label>
        <Select value={courier} onValueChange={(v) => setCourier(v as Courier)}>
          <SelectTrigger id={`${uid}-courier`} className="mt-2 w-full">
            <SelectValue placeholder="Choose courier" />
          </SelectTrigger>
          <SelectContent>
            {COURIERS.map((c) => (
              <SelectItem key={c} value={c}>
                {COURIER_LABEL[c]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label htmlFor={`${uid}-tracking`}>Tracking number</Label>
        <Input
          id={`${uid}-tracking`}
          value={trackingNumber}
          onChange={(e) => setTracking(e.target.value)}
          className="mt-2 uppercase"
          placeholder="e.g. 7712345678"
        />
      </div>
    </div>
  );
}

/** Fix a wrong courier / tracking number after dispatch, optionally re-sending the email. */
function TrackingEditor({ order, emailConfigured }: { order: Props["order"]; emailConfigured: boolean }) {
  const uid = useId();
  const [courier, setCourier] = useState<Courier | "">(order.courier ?? "");
  const [trackingNumber, setTracking] = useState(order.trackingNumber ?? "");
  const [pending, start] = useTransition();
  const changed =
    courier !== (order.courier ?? "") || trackingNumber.trim().toUpperCase() !== (order.trackingNumber ?? "");

  function save(resendEmail: boolean) {
    start(async () => {
      const r = await saveOrderTracking({ orderId: order.id, courier: courier || null, trackingNumber, resendEmail });
      if (!r.ok) return void toast.error(r.error);
      toast.success("Tracking saved.");
      emailToast(r.data.email);
    });
  }

  return (
    <section className={card}>
      <h2 className={title}>Tracking</h2>
      <TrackingFields
        uid={uid}
        courier={courier}
        setCourier={setCourier}
        trackingNumber={trackingNumber}
        setTracking={setTracking}
      />
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-full"
          disabled={pending || !changed}
          onClick={() => save(false)}
        >
          Save
        </Button>
        {order.hasEmail && emailConfigured && ["shipped", "out_for_delivery"].includes(order.status) && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="rounded-full"
            disabled={pending || !courier || !trackingNumber.trim()}
            onClick={() => save(true)}
          >
            <Send className="size-4" aria-hidden /> Save &amp; email customer again
          </Button>
        )}
      </div>
    </section>
  );
}
