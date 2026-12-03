"use client";

import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { LeafMark } from "@/components/brand/logo";
import { Reveal } from "@/components/effects/reveal";

const email = z.email("Please enter a valid email address.");

export function Newsletter() {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const r = email.safeParse(value.trim());
    if (!r.success) {
      setError(r.error.issues[0].message);
      return;
    }
    // UI only: wire this to your email provider (Mailchimp, Klaviyo, etc.).
    setError(null);
    setValue("");
    toast.success("You’re on the list", { description: "Watch your inbox for new arrivals and private offers." });
  }

  return (
    <section aria-labelledby="newsletter-title" className="container-page pb-20 lg:pb-28">
      <Reveal className="relative overflow-hidden rounded-[2.5rem] bg-navy px-6 py-16 text-center text-ivory sm:px-12 lg:py-20">
        <span aria-hidden className="arch absolute inset-x-[15%] top-10 -bottom-40 border border-gold/20" />
        <div className="relative mx-auto max-w-xl">
          <LeafMark className="mx-auto h-8 w-11" />
          <h2 id="newsletter-title" className="display-md mt-5">
            Join the Orvi Circle
          </h2>
          <p className="subhead mt-3 text-ivory/85">
            First look at new arrivals, private sale access and store events.
          </p>
          <form onSubmit={submit} noValidate className="mt-9 flex flex-col gap-3 sm:flex-row">
            <label htmlFor="newsletter-email" className="sr-only">
              Email address
            </label>
            <input
              id="newsletter-email"
              type="email"
              autoComplete="email"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              aria-invalid={!!error}
              aria-describedby={error ? "newsletter-error" : undefined}
              placeholder="Your email address"
              className="h-14 flex-1 rounded-full border border-ivory/25 bg-ivory/5 px-6 text-ivory placeholder:text-ivory/55 focus-visible:border-gold focus-visible:outline-none"
            />
            <button
              type="submit"
              className="h-14 rounded-full bg-gold px-9 text-sm font-semibold tracking-[0.2em] text-navy uppercase shadow-gold transition-transform hover:-translate-y-0.5"
            >
              Subscribe
            </button>
          </form>
          <p id="newsletter-error" role="alert" className="mt-3 min-h-5 text-sm text-sale-soft">
            {error}
          </p>
        </div>
      </Reveal>
    </section>
  );
}
