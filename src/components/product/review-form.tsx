"use client";

import { useId, useState, useTransition } from "react";
import { Loader2, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { submitReview } from "@/server/actions/reviews";

const LABELS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

export function ReviewForm({ productId, productName }: { productId: string; productName: string }) {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();

  if (done) {
    return (
      <p role="status" className="rounded-2xl bg-card p-5 text-sm shadow-soft">
        Thank you! Your review will appear here once our team has checked it.
      </p>
    );
  }
  if (!open) {
    return (
      <Button variant="outline" className="rounded-full" onClick={() => setOpen(true)}>
        Write a review
      </Button>
    );
  }

  const fieldError = (k: string) =>
    errors[k]?.[0] && (
      <p id={`${uid}-${k}-error`} className="mt-1.5 text-sm text-sale">
        {errors[k]![0]}
      </p>
    );

  return (
    <form
      className="grid max-w-xl gap-4 rounded-2xl bg-card p-5 shadow-soft sm:p-6"
      aria-label={`Review ${productName}`}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        start(async () => {
          const r = await submitReview({
            productId,
            rating,
            name: String(fd.get("name") ?? ""),
            title: String(fd.get("title") ?? ""),
            comment: String(fd.get("comment") ?? ""),
          });
          if (r.ok) return setDone(true);
          setErrors(r.fieldErrors ?? {});
          setError(r.fieldErrors ? null : r.error);
        });
      }}
    >
      <fieldset>
        <legend className="text-sm font-medium">Your rating</legend>
        <div className="mt-2 flex items-center gap-1" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer" onMouseEnter={() => setHover(n)}>
              <input
                type="radio"
                name={`${uid}-rating`}
                value={n}
                checked={rating === n}
                onChange={() => setRating(n)}
                className="peer sr-only"
              />
              <Star
                className={cn(
                  "size-7 rounded-sm transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-ring",
                  n <= (hover || rating) ? "fill-gold text-gold" : "text-border",
                )}
                aria-hidden
              />
              <span className="sr-only">
                {n} {n === 1 ? "star" : "stars"}
              </span>
            </label>
          ))}
          <span className="ml-2 text-sm text-muted-foreground">{LABELS[hover || rating]}</span>
        </div>
        {fieldError("rating")}
      </fieldset>
      <div>
        <Label htmlFor={`${uid}-name`}>Your name</Label>
        <Input id={`${uid}-name`} name="name" maxLength={60} autoComplete="name" className="mt-2" />
        {fieldError("name")}
      </div>
      <div>
        <Label htmlFor={`${uid}-title`}>Title (optional)</Label>
        <Input
          id={`${uid}-title`}
          name="title"
          maxLength={80}
          className="mt-2"
          placeholder="e.g. Comfortable all day"
        />
      </div>
      <div>
        <Label htmlFor={`${uid}-comment`}>Your review</Label>
        <Textarea
          id={`${uid}-comment`}
          name="comment"
          maxLength={1500}
          className="mt-2 min-h-28"
          placeholder="How is the fit, comfort and quality?"
        />
        {fieldError("comment")}
      </div>
      {error && (
        <p role="alert" className="text-sm text-sale">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" className="rounded-full" disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} Submit review
        </Button>
        <Button type="button" variant="ghost" className="rounded-full" onClick={() => setOpen(false)}>
          Cancel
        </Button>
        <p className="text-xs text-muted-foreground">Reviews are checked by our team before they appear.</p>
      </div>
    </form>
  );
}
