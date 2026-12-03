"use client";

import { motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from "motion/react";
import { useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { usePointerFine } from "@/hooks/use-pointer-fine";
import { usePrefersReducedMotion } from "@/hooks/use-reduced-motion";

interface TiltCardProps {
  children: ReactNode;
  className?: string;
  /** Max rotation in degrees. */
  max?: number;
  /** Show the cursor-following light glare. */
  glare?: boolean;
  /** Lift (px) on hover. */
  lift?: number;
  /** Stagger (s) for the touch-device auto-float, so neighbouring cards don't bob in sync. */
  floatDelay?: number;
}

/**
 * 3D tilt toward the cursor with a soft glare. Pure CSS 3D transforms via Motion springs.
 * Touch devices get a gentle auto-float; reduced-motion users get a static card.
 */
export function TiltCard({ children, className, max = 8, glare = true, lift = 6, floatDelay = 0 }: TiltCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = usePrefersReducedMotion();
  const fine = usePointerFine();
  const interactive = fine && !reduce;

  // Pointer position normalised to -0.5..0.5
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const hover = useMotionValue(0);
  const spring = { stiffness: 220, damping: 22, mass: 0.6 };
  const rotateX = useSpring(useTransform(py, [-0.5, 0.5], [max, -max]), spring);
  const rotateY = useSpring(useTransform(px, [-0.5, 0.5], [-max, max]), spring);
  const y = useSpring(useTransform(hover, [0, 1], [0, -lift]), spring);
  const glareX = useTransform(px, [-0.5, 0.5], [0, 100]);
  const glareY = useTransform(py, [-0.5, 0.5], [0, 100]);
  const glareOpacity = useSpring(hover, spring);
  const glareBg = useMotionTemplate`radial-gradient(circle at ${glareX}% ${glareY}%, color-mix(in oklab, var(--orvi-ivory) 55%, transparent), transparent 55%)`;

  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    px.set((e.clientX - r.left) / r.width - 0.5);
    py.set((e.clientY - r.top) / r.height - 0.5);
  }
  function onLeave() {
    px.set(0);
    py.set(0);
    hover.set(0);
  }

  return (
    // Same element tree in every mode so children never remount when the pointer type resolves.
    <div
      style={{ perspective: 900, animationDelay: `${floatDelay}s` }}
      // coarse-float only applies on touch devices (media query) and is disabled by the reduced-motion CSS rule
      className={cn("h-full", !interactive && "coarse-float")}
    >
      <motion.div
        ref={ref}
        onPointerMove={interactive ? onMove : undefined}
        onPointerEnter={interactive ? () => hover.set(1) : undefined}
        onPointerLeave={interactive ? onLeave : undefined}
        style={interactive ? { rotateX, rotateY, y, transformStyle: "preserve-3d" } : undefined}
        className={cn("relative h-full", interactive && "will-change-transform", className)}
      >
        {children}
        {glare && interactive && (
          <motion.span
            aria-hidden
            style={{ background: glareBg, opacity: glareOpacity }}
            className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] mix-blend-soft-light"
          />
        )}
      </motion.div>
    </div>
  );
}
