"use client";

import { ThemeProvider } from "next-themes";
import { MotionConfig } from "motion/react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { usePrefersReducedMotion } from "@/hooks/use-reduced-motion";

export function Providers({ children }: { children: React.ReactNode }) {
  const reduce = usePrefersReducedMotion();
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
      {/* Honour prefers-reduced-motion for every Motion animation. Not reducedMotion="user": that reads the
          media query during hydration and makes server/client markup differ. "never" until hydrated. */}
      <MotionConfig reducedMotion={reduce ? "always" : "never"}>
        <TooltipProvider>{children}</TooltipProvider>
      </MotionConfig>
    </ThemeProvider>
  );
}
