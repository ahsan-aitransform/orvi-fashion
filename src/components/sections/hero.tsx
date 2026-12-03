"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { motion, useMotionValue, useScroll, useSpring, useTransform } from "motion/react";
import { ArrowRight } from "lucide-react";
import { LeafMark } from "@/components/brand/logo";
import { site } from "@/lib/site";
import { usePointerFine } from "@/hooks/use-pointer-fine";
import { usePrefersReducedMotion } from "@/hooks/use-reduced-motion";

const ease = [0.22, 1, 0.36, 1] as const;

// Fanlight sunburst: rays from the base centre of a 100×40 viewBox (clipped by the arch).
const RAYS = Array.from({ length: 13 }, (_, i) => {
  const a = (Math.PI * (i + 1)) / 14;
  return { a: i, x: +(50 - Math.cos(a) * 70).toFixed(2), y: +(40 - Math.sin(a) * 56).toFixed(2) };
});
const rise = (delay: number) => ({
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.9, delay, ease },
});

/**
 * Hero from "Website hero (desktop/mobile).png": navy canvas, Cinzel headline, storefront photo in a
 * arched doorway frame. Depth: glow, photo and seal move at different rates with the
 * mouse and on scroll; the arch tilts toward the cursor and floats over a breathing shadow.
 */
export function Hero() {
  const ref = useRef<HTMLElement>(null);
  const reduce = usePrefersReducedMotion();
  const fine = usePointerFine();
  const live = fine && !reduce;

  // Mouse position normalised to -0.5..0.5 across the hero
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const s = { stiffness: 90, damping: 20, mass: 0.8 };
  const smx = useSpring(mx, s);
  const smy = useSpring(my, s);

  // Each layer gets its own depth factor
  const glowX = useTransform(smx, (v) => v * -40);
  const glowY = useTransform(smy, (v) => v * -40);
  const photoX = useTransform(smx, (v) => v * 26);
  const photoY = useTransform(smy, (v) => v * 26);
  const rotateY = useTransform(smx, (v) => v * 10);
  const rotateX = useTransform(smy, (v) => v * -8);
  const cardX = useTransform(smx, (v) => v * 44);
  const cardY = useTransform(smy, (v) => v * 44);
  const textX = useTransform(smx, (v) => v * -8);

  // Scroll: text drifts up faster than the arch
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  // `motionScale` is 1 normally and 0 for reduced motion. It's a motion value (set after hydration)
  // rather than a render-time branch, so server and client render identical markup.
  const motionScale = useMotionValue(1);
  useEffect(() => motionScale.set(reduce ? 0 : 1), [reduce, motionScale]);
  const textScroll = useTransform(() => scrollYProgress.get() * -120 * motionScale.get());
  const archScroll = useTransform(() => scrollYProgress.get() * -50 * motionScale.get());
  const fade = useTransform(() => 1 - Math.min(scrollYProgress.get() / 0.8, 1) * 0.8 * motionScale.get());

  function onMove(e: React.PointerEvent) {
    if (!live) return;
    const r = ref.current!.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width - 0.5);
    my.set((e.clientY - r.top) / r.height - 0.5);
  }

  return (
    <section
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={() => {
        mx.set(0);
        my.set(0);
      }}
      aria-labelledby="hero-title"
      className="relative isolate overflow-hidden bg-navy text-ivory"
    >
      {/* Background depth: warm gold glow + faint concentric arches */}
      <motion.div aria-hidden style={{ x: glowX, y: glowY }} className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute top-1/2 right-[-10%] size-[60rem] -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--orvi-gold)_16%,transparent),transparent)]" />
        <div className="absolute -top-40 -left-40 size-[36rem] rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--orvi-slate)_35%,transparent),transparent)]" />
      </motion.div>

      <div className="container-page grid items-center gap-10 pt-10 pb-16 sm:pt-14 lg:min-h-[calc(100svh-5rem)] lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:py-20">
        <motion.div style={{ x: textX, y: textScroll, opacity: fade }} className="relative z-10 contents lg:block">
          <motion.p {...rise(0.05)} className="eyebrow order-1 flex items-center gap-4 text-gold">
            <span className="hidden h-px w-12 bg-gold sm:block" aria-hidden />
            Now open · {site.address.street}, {site.address.city}
          </motion.p>

          <h1 id="hero-title" className="display-xl order-2 -mt-4 lg:mt-6">
            <motion.span {...rise(0.15)} className="block">
              Step Into
            </motion.span>
            <motion.span {...rise(0.28)} className="block text-gold">
              Elegance
            </motion.span>
          </h1>

          <motion.p {...rise(0.4)} className="subhead order-3 -mt-4 text-ivory/90 sm:text-3xl lg:mt-8">
            {site.tagline}
          </motion.p>

          <motion.p
            {...rise(0.5)}
            className="order-5 hidden max-w-xl text-base leading-relaxed text-ivory/75 sm:block lg:mt-6 lg:text-lg"
          >
            Sneakers, heels, formal and casual shoes for men, women and kids. Explore the latest collection online or
            visit our new store.
          </motion.p>

          <motion.div {...rise(0.6)} className="order-6 flex flex-col gap-4 sm:flex-row lg:mt-10">
            <Link
              href="/shop"
              className="group inline-flex h-14 items-center justify-center gap-3 rounded-full bg-gold px-9 text-sm font-semibold tracking-[0.22em] text-navy uppercase shadow-gold transition-all duration-300 hover:-translate-y-0.5 hover:bg-gold-hover active:translate-y-0"
            >
              Shop Now
              <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
            </Link>
            <Link
              href="/contact"
              className="inline-flex h-14 items-center justify-center rounded-full border border-ivory/40 px-9 text-sm font-medium tracking-[0.22em] uppercase transition-all duration-300 hover:-translate-y-0.5 hover:border-gold hover:text-gold"
            >
              Visit Our Store
            </Link>
          </motion.div>
        </motion.div>

        {/* Arched-doorway visual: an elliptical fanlight crowns the storefront photo, so the full sign
            stays visible (a semicircular crop would cut the "O" and "I" of the ORVI sign). */}
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.2, delay: 0.2, ease }}
          style={{ y: archScroll }}
          className="relative order-4 mx-auto w-[calc(100%-3rem)] max-w-[20rem] sm:max-w-sm lg:order-none lg:mx-auto lg:max-w-[26rem]"
        >
          {/* @container: cqw units size the fanlight to the frame width */}
          <div style={{ perspective: 1200 }} className="@container relative">
            <motion.div style={{ x: photoX, y: photoY, rotateX, rotateY, transformStyle: "preserve-3d" }}>
              <div className="animate-float">
                <div className="arch-door relative overflow-hidden bg-midnight shadow-[0_40px_80px_-30px_rgba(0,0,0,0.65)] ring-1 ring-gold/30">
                  {/* Fanlight */}
                  <div
                    aria-hidden
                    className="relative h-[40cqw] bg-[radial-gradient(ellipse_at_50%_100%,var(--color-navy-raised),var(--orvi-midnight)_75%)]"
                  >
                    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="absolute inset-0 size-full">
                      <g className="stroke-gold" strokeWidth="0.25" fill="none" vectorEffect="non-scaling-stroke">
                        {RAYS.map((r) => (
                          <line
                            key={r.a}
                            x1="50"
                            y1="40"
                            x2={r.x}
                            y2={r.y}
                            strokeOpacity="0.35"
                            vectorEffect="non-scaling-stroke"
                          />
                        ))}
                        <ellipse
                          cx="50"
                          cy="40"
                          rx="16"
                          ry="13"
                          strokeOpacity="0.55"
                          vectorEffect="non-scaling-stroke"
                        />
                        <ellipse
                          cx="50"
                          cy="40"
                          rx="34"
                          ry="27"
                          strokeOpacity="0.3"
                          vectorEffect="non-scaling-stroke"
                        />
                      </g>
                    </svg>
                    <div className="absolute inset-x-0 bottom-[10%] flex flex-col items-center gap-1.5">
                      <LeafMark className="h-[7cqw] w-[9.5cqw] drop-shadow-[0_0_12px_color-mix(in_oklab,var(--orvi-gold)_55%,transparent)]" />
                      <span className="text-[max(0.5rem,2.4cqw)] font-medium tracking-[0.45em] text-gold/90 uppercase">
                        Est. 2026
                      </span>
                    </div>
                  </div>
                  {/* Transom: double gold line */}
                  <div aria-hidden className="h-[3px] bg-gold/85" />
                  <div aria-hidden className="mt-[3px] h-px bg-gold/40" />
                  {/* Storefront photo, full width so the sign fits edge to edge */}
                  <div className="relative aspect-[488/600]">
                    <Image
                      src="/images/store-front.jpg"
                      alt="The Orvi Fashion storefront on Nishter Road, Multan"
                      fill
                      priority
                      sizes="(min-width: 1024px) 416px, (min-width: 640px) 384px, 320px"
                      className="object-cover object-top"
                    />
                    <div
                      aria-hidden
                      className="absolute inset-0 bg-gradient-to-t from-navy/30 via-transparent to-navy/10"
                    />
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
          {/* Soft shadow that shrinks as the arch floats up (outside the frame) */}
          <div aria-hidden className="mx-auto mt-8 h-5 w-3/4 animate-float-shadow rounded-[50%] bg-midnight blur-md" />

          {/* Rotating gold seal: evergreen brand detail that floats at its own parallax depth */}
          <motion.div
            style={{ x: cardX, y: cardY }}
            className="absolute bottom-10 -left-6 z-10 sm:bottom-16 sm:-left-12 lg:-left-20"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.9, delay: 0.9, ease }}
              className="relative grid size-24 place-items-center rounded-full border border-gold/60 bg-midnight/90 shadow-lift backdrop-blur sm:size-32"
            >
              <svg viewBox="0 0 100 100" aria-hidden className="absolute inset-1.5 animate-[spin_28s_linear_infinite]">
                <defs>
                  <path id="seal-circle" d="M50,50 m-38,0 a38,38 0 1,1 76,0 a38,38 0 1,1 -76,0" />
                </defs>
                {/* textLength = circumference (2π·38 ≈ 238.8) so the phrase wraps the ring exactly once */}
                <text className="fill-gold font-sans text-[8.2px] font-medium uppercase">
                  <textPath href="#seal-circle" textLength="236" lengthAdjust="spacing">
                    Orvi Fashion · Step Into Elegance ·
                  </textPath>
                </text>
              </svg>
              <LeafMark className="h-7 w-9 sm:h-9 sm:w-12" />
              <span className="sr-only">Orvi Fashion, step into elegance</span>
            </motion.div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
