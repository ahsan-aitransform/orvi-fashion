"use client";

import { useId, useState, useTransition } from "react";
import { Loader2, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CUSTOMER_TAGS, MAX_TAGS, WARNING_TAGS } from "@/lib/customers";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { addCustomerNote, deleteCustomerNote, setCustomerTags } from "@/server/actions/customers";

const card = "rounded-2xl bg-card p-5 shadow-soft ring-1 ring-border sm:p-6";
const title = "mb-4 text-xs font-semibold tracking-[0.2em] text-muted-foreground uppercase";

export function CustomerTags({ customerId, tags }: { customerId: string; tags: string[] }) {
  const uid = useId();
  const [pending, start] = useTransition();
  const [custom, setCustom] = useState("");

  function save(next: string[]) {
    start(async () => {
      const r = await setCustomerTags({ customerId, tags: next });
      if (!r.ok) toast.error(r.error);
    });
  }
  const has = (t: string) => tags.some((x) => x.toLowerCase() === t.toLowerCase());
  const toggle = (t: string) => save(has(t) ? tags.filter((x) => x.toLowerCase() !== t.toLowerCase()) : [...tags, t]);
  const extra = tags.filter((t) => !(CUSTOMER_TAGS as readonly string[]).includes(t));

  return (
    <section className={card}>
      <h2 className={cn(title, "flex items-center gap-2")}>
        Tags {pending && <Loader2 className="size-3.5 animate-spin" aria-label="Saving" />}
      </h2>
      <div className="flex flex-wrap gap-2">
        {[...CUSTOMER_TAGS, ...extra].map((t) => {
          const on = has(t);
          const warn = WARNING_TAGS.includes(t);
          return (
            <button
              key={t}
              type="button"
              aria-pressed={on}
              disabled={pending || (!on && tags.length >= MAX_TAGS)}
              onClick={() => toggle(t)}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-sm transition-colors disabled:opacity-50",
                on
                  ? warn
                    ? "border-sale bg-sale text-ivory"
                    : "border-navy bg-navy text-ivory dark:border-gold dark:bg-gold dark:text-navy"
                  : "hover:border-foreground",
              )}
            >
              {t}
              {on && <X className="size-3" aria-hidden />}
            </button>
          );
        })}
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const t = custom.trim();
          if (!t || has(t)) return setCustom("");
          save([...tags, t]);
          setCustom("");
        }}
      >
        <label htmlFor={`${uid}-tag`} className="sr-only">
          New tag
        </label>
        <Input
          id={`${uid}-tag`}
          value={custom}
          maxLength={24}
          onChange={(e) => setCustom(e.target.value)}
          placeholder="Add your own tag"
          className="h-9 rounded-full"
        />
        <Button
          type="submit"
          variant="outline"
          size="sm"
          className="h-9 rounded-full"
          disabled={pending || !custom.trim()}
        >
          <Plus className="size-4" aria-hidden /> Add
        </Button>
      </form>
      <p className="mt-3 text-xs text-muted-foreground">
        “Fake orders” and “Blocked” show a red COD warning on this customer’s orders.
      </p>
    </section>
  );
}

type Note = { id: string; note: string; createdAt: Date; authorId: string | null; author: { name: string } | null };

export function CustomerNotes({
  customerId,
  notes,
  currentUserId,
  canDeleteAny,
}: {
  customerId: string;
  notes: Note[];
  currentUserId: string;
  canDeleteAny: boolean;
}) {
  const uid = useId();
  const [pending, start] = useTransition();
  const [text, setText] = useState("");

  return (
    <section className={card}>
      <h2 className={title}>Notes</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await addCustomerNote({ customerId, note: text });
            if (!r.ok) return void toast.error(r.error);
            setText("");
          });
        }}
      >
        <label htmlFor={`${uid}-note`} className="sr-only">
          New note
        </label>
        <Textarea
          id={`${uid}-note`}
          value={text}
          maxLength={1000}
          onChange={(e) => setText(e.target.value)}
          placeholder="e.g. Prefers delivery after 6pm · refused parcel, said he didn’t order"
          className="min-h-20"
        />
        <Button type="submit" size="sm" className="mt-2 rounded-full" disabled={pending || !text.trim()}>
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} Add note
        </Button>
      </form>
      {notes.length > 0 && (
        <ul className="mt-5 divide-y border-t">
          {notes.map((n) => (
            <li key={n.id} className="flex gap-3 py-3 text-sm">
              <div className="flex-1">
                <p className="whitespace-pre-line">{n.note}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {n.author?.name ?? "Former staff"} · {formatDateTime(n.createdAt)}
                </p>
              </div>
              {(canDeleteAny || n.authorId === currentUserId) && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 shrink-0"
                  aria-label="Delete note"
                  disabled={pending}
                  onClick={() => {
                    if (!confirm("Delete this note?")) return;
                    start(async () => {
                      const r = await deleteCustomerNote({ noteId: n.id });
                      if (!r.ok) toast.error(r.error);
                    });
                  }}
                >
                  <Trash2 className="size-4" aria-hidden />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
