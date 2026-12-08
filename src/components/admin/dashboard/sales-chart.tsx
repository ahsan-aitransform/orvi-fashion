import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

type Point = { day: string; value: number; orders: number };

const dayLabel = new Intl.DateTimeFormat("en-PK", { day: "numeric", month: "short", timeZone: "UTC" });
const fmtDay = (d: string) => dayLabel.format(new Date(`${d}T00:00:00Z`));

/** Clean axis maximum and 3 ticks for rupee values (paisa in, paisa out). */
function niceTicks(maxPaisa: number) {
  const max = Math.max(1, maxPaisa / 100);
  const step0 = max / 3;
  const mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= step0) ?? 10 * mag;
  return [step, step * 2, step * 3].map((t) => t * 100);
}
const compact = (paisa: number) => {
  const rs = paisa / 100;
  return rs >= 1000 ? `${(rs / 1000).toLocaleString("en-PK", { maximumFractionDigits: 1 })}K` : String(Math.round(rs));
};

/**
 * Daily value of orders placed (single series, columns from one baseline). Each column has a hover /
 * focus tooltip and an accessible name; the same numbers are in the table view below the chart.
 */
export function SalesChart({ series }: { series: Point[] }) {
  const ticks = niceTicks(Math.max(...series.map((p) => p.value)));
  const top = ticks[ticks.length - 1];
  const labelEvery = series.length > 31 ? 14 : series.length > 7 ? 7 : 1;
  const total = series.reduce((n, p) => n + p.value, 0);

  return (
    <figure className="pt-3">
      <div className="flex gap-2">
        {/* y axis */}
        <div className="relative w-10 shrink-0 text-right text-[0.7rem] text-muted-foreground tabular-nums" aria-hidden>
          {[0, ...ticks].map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ bottom: `${(t / top) * 100}%` }}>
              {compact(t)}
            </span>
          ))}
        </div>
        <div className="relative h-56 flex-1">
          {/* recessive grid */}
          {ticks.map((t) => (
            <span
              key={t}
              className="absolute inset-x-0 border-t border-dashed border-border/70"
              style={{ bottom: `${(t / top) * 100}%` }}
              aria-hidden
            />
          ))}
          <span className="absolute inset-x-0 bottom-0 border-t border-border" aria-hidden />
          <ol className="absolute inset-0 flex items-end gap-0.5" aria-label="Orders placed per day">
            {series.map((p) => (
              <li key={p.day} className="group relative flex h-full flex-1 items-end justify-center">
                <span
                  tabIndex={0}
                  aria-label={`${fmtDay(p.day)}: ${formatPrice(p.value)}, ${p.orders} ${p.orders === 1 ? "order" : "orders"}`}
                  className="flex h-full w-full max-w-6 items-end justify-center outline-none"
                >
                  <span
                    className={cn(
                      "block w-full rounded-t-[4px] bg-navy transition-opacity group-hover:opacity-80 dark:bg-gold",
                      p.value === 0 && "h-0",
                    )}
                    style={p.value ? { height: `max(2px, ${(p.value / top) * 100}%)` } : undefined}
                  />
                </span>
                <span
                  role="tooltip"
                  className="pointer-events-none absolute bottom-full z-10 mb-1 hidden rounded-lg bg-popover px-2.5 py-1.5 text-xs whitespace-nowrap text-popover-foreground shadow-lift ring-1 ring-border group-focus-within:block group-hover:block"
                >
                  <span className="block font-medium">{fmtDay(p.day)}</span>
                  {formatPrice(p.value)} · {p.orders} {p.orders === 1 ? "order" : "orders"}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
      {/* x axis */}
      <div className="mt-2 ml-12 flex gap-0.5 text-[0.7rem] text-muted-foreground" aria-hidden>
        {series.map((p, i) => (
          <span key={p.day} className="flex-1 text-center whitespace-nowrap">
            {(series.length - 1 - i) % labelEvery === 0 ? fmtDay(p.day) : ""}
          </span>
        ))}
      </div>
      <figcaption className="sr-only">
        Total {formatPrice(total)} over {series.length} days.
      </figcaption>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">Show as table</summary>
        <div className="mt-2 max-h-64 overflow-y-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="py-1 font-medium">Day</th>
                <th className="py-1 text-right font-medium">Orders</th>
                <th className="py-1 text-right font-medium">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y tabular-nums">
              {[...series].reverse().map((p) => (
                <tr key={p.day}>
                  <td className="py-1">{fmtDay(p.day)}</td>
                  <td className="py-1 text-right">{p.orders}</td>
                  <td className="py-1 text-right">{formatPrice(p.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
