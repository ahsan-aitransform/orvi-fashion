import { cn } from "@/lib/utils";

/**
 * Orvi logo artwork, inlined from /public/logo/*.svg so the wordmark renders in the
 * page's Cinzel/Montserrat (an <img> SVG cannot use web fonts and would fall back to Georgia).
 * variant "white" = orvi-logo-white.svg (dark backgrounds), "navy" = orvi-logo-navy.svg (light backgrounds).
 */
const LEAF_PATHS = (
  <>
    <path d="M20 2 C24.5 8 24.5 16 20 22 C15.5 16 15.5 8 20 2Z" />
    <path d="M17.5 22 C11 21 5.5 16 4 9 C10 11 15.5 15.5 17.5 22Z" />
    <path d="M22.5 22 C29 21 34.5 16 36 9 C30 11 24.5 15.5 22.5 22Z" />
  </>
);

export function LeafMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 30" aria-hidden className={cn("fill-gold", className)}>
      {LEAF_PATHS}
      <path d="M9 25 Q20 29 31 25" className="stroke-gold" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** Stacked primary logo (ORVI + leaf + — FASHION —). */
export function Logo({ variant = "white", className }: { variant?: "white" | "navy"; className?: string }) {
  const ink = variant === "white" ? "fill-ivory" : "fill-navy";
  const line = variant === "white" ? "stroke-ivory" : "stroke-navy";
  const leaf = variant === "white" ? "fill-gold" : "fill-gold-deep";
  const leafStroke = variant === "white" ? "stroke-gold" : "stroke-gold-deep";
  return (
    <svg viewBox="40 30 520 230" role="img" aria-label="Orvi Fashion" className={className}>
      <text
        x="300"
        y="185"
        textAnchor="middle"
        className={cn("font-display", ink)}
        fontWeight="500"
        fontSize="130"
        letterSpacing="5"
      >
        ORVI
      </text>
      <g transform="translate(419 42) scale(1.6)" className={leaf}>
        {LEAF_PATHS}
        <path d="M9 25 Q20 29 31 25" className={leafStroke} strokeWidth="1.6" fill="none" strokeLinecap="round" />
      </g>
      <line x1="110" y1="236" x2="170" y2="236" className={line} strokeWidth="2" />
      <text
        x="300"
        y="246"
        textAnchor="middle"
        className={cn("font-sans", ink)}
        fontWeight="500"
        fontSize="28"
        letterSpacing="14"
      >
        FASHION
      </text>
      <line x1="430" y1="236" x2="490" y2="236" className={line} strokeWidth="2" />
    </svg>
  );
}

/** Horizontal lockup for the navbar: leaf + ORVI + FASHION (as in the hero mockup). */
export function LogoLockup({ tone = "light", compact = false }: { tone?: "light" | "dark"; compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LeafMark className="h-6 w-8 sm:h-7 sm:w-9" />
      <span
        className={cn(
          "font-display text-2xl font-medium tracking-[0.06em] sm:text-[1.7rem]",
          tone === "light" ? "text-ivory" : "text-navy",
        )}
      >
        ORVI
      </span>
      {!compact && (
        <span
          className={cn(
            "mt-1 hidden text-[0.65rem] font-medium tracking-[0.42em] sm:inline",
            tone === "light" ? "text-gold" : "text-gold-deep",
          )}
        >
          FASHION
        </span>
      )}
    </span>
  );
}
