"use client";

import { motion, useMotionValue, useScroll, useTransform } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";
import { usePrefersReducedMotion } from "@/hooks/use-reduced-motion";

interface ParallaxProps {
  children: ReactNode;
  /** Travel in px across the element's pass through the viewport. Negative moves up faster. */
  offset?: number;
  className?: string;
}

/** Scroll-linked vertical drift. Layers with different offsets create depth. */
export function Parallax({ children, offset = 60, className }: ParallaxProps) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = usePrefersReducedMotion();
  // Motion value (not a render branch) keeps SSR and hydration markup identical.
  const scale = useMotionValue(1);
  useEffect(() => scale.set(reduce ? 0 : 1), [reduce, scale]);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(() => (offset - 2 * offset * scrollYProgress.get()) * scale.get());
  return (
    <motion.div ref={ref} style={{ y }} className={className}>
      {children}
    </motion.div>
  );
}
