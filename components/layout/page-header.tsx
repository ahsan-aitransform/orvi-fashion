/** Compact navy page header used across inner pages. */
export function PageHeader({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle?: string }) {
  return (
    <div className="relative overflow-hidden bg-navy text-ivory">
      <span aria-hidden className="arch absolute -right-20 -bottom-40 h-80 w-64 border border-gold/25 sm:right-[10%]" />
      <div className="container-page relative py-12 lg:py-16">
        <p className="eyebrow text-gold">{eyebrow}</p>
        <h1 className="display-lg mt-3">{title}</h1>
        {subtitle && <p className="subhead mt-2 text-ivory/80">{subtitle}</p>}
      </div>
    </div>
  );
}
