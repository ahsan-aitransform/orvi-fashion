import { AlertTriangle, ShieldAlert } from "lucide-react";
import { WARNING_TAGS, type CustomerRisk } from "@/lib/customers";
import { cn } from "@/lib/utils";

export function TagPills({ tags, className }: { tags: string[]; className?: string }) {
  if (!tags.length) return null;
  return (
    <span className={cn("flex flex-wrap gap-1", className)}>
      {tags.map((t) => (
        <span
          key={t}
          className={cn(
            "rounded-full px-2 py-0.5 text-[0.65rem] font-medium",
            WARNING_TAGS.includes(t)
              ? "bg-sale/15 text-sale"
              : t === "VIP"
                ? "bg-gold/20 text-gold-text"
                : "bg-muted text-muted-foreground",
          )}
        >
          {t}
        </span>
      ))}
    </span>
  );
}

/** COD warning: red for high risk, amber to watch. */
export function RiskNote({ risk, className }: { risk: CustomerRisk; className?: string }) {
  if (!risk) return null;
  const Icon = risk.level === "high" ? ShieldAlert : AlertTriangle;
  return (
    <p
      className={cn(
        "flex items-start gap-2 rounded-xl p-3 text-sm",
        risk.level === "high" ? "bg-sale/10 text-sale" : "bg-gold/15 text-gold-text",
        className,
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>
        <span className="font-medium">{risk.level === "high" ? "High COD risk" : "Watch this customer"}:</span>{" "}
        {risk.reason}. Call to confirm before dispatch.
      </span>
    </p>
  );
}
