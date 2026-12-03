import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export function EmptyState({
  icon: Icon,
  title,
  text,
  cta = { label: "Start shopping", href: "/shop" },
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  cta?: { label: string; href: string };
}) {
  return (
    <div className="flex flex-col items-center py-16 text-center">
      <div className="arch grid h-44 w-32 place-items-center bg-card shadow-soft">
        <Icon className="size-9 text-gold-text" aria-hidden />
      </div>
      <h2 className="display-md mt-8">{title}</h2>
      <p className="subhead mt-3 max-w-md text-muted-foreground">{text}</p>
      <Button asChild className="mt-8 h-12 rounded-full px-8 tracking-[0.18em] uppercase">
        <Link href={cta.href}>{cta.label}</Link>
      </Button>
    </div>
  );
}
