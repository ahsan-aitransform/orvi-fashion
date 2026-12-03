import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/effects/reveal";
import { cn } from "@/lib/utils";

interface SectionHeadingProps {
  eyebrow: string;
  title: string;
  subtitle?: string;
  action?: { label: string; href: string };
  align?: "left" | "center";
  id?: string;
  className?: string;
}

/** "COLLECTIONS / Shop by Category / View all →" heading pattern from the category mockup. */
export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  action,
  align = "left",
  id,
  className,
}: SectionHeadingProps) {
  return (
    <Reveal
      className={cn(
        "flex flex-col gap-6 md:flex-row md:items-end md:justify-between",
        align === "center" && "items-center text-center md:flex-col md:items-center",
        className,
      )}
    >
      <div className={cn(align === "center" && "mx-auto max-w-2xl")}>
        <p className="eyebrow text-gold-text">{eyebrow}</p>
        <h2 id={id} className="display-lg mt-4">
          {title}
        </h2>
        {subtitle && <p className="subhead mt-3 text-muted-foreground">{subtitle}</p>}
      </div>
      {action && (
        <Link
          href={action.href}
          className="eyebrow group inline-flex shrink-0 items-center gap-2 text-gold-text transition-colors hover:text-foreground"
        >
          {action.label}
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
        </Link>
      )}
    </Reveal>
  );
}
