import { Footprints, Gem, RotateCcw, Truck } from "lucide-react";
import { Reveal } from "@/components/effects/reveal";
import { TiltCard } from "@/components/effects/tilt-card";
import { SectionHeading } from "./section-heading";
import { getPublicSettings } from "@/server/queries/catalog";
import { formatPrice } from "@/lib/format";

const reasonsFor = (threshold: number) => [
  {
    icon: Footprints,
    title: "All-day comfort",
    text: "Cushioned insoles and fitted lasts, tested for long days on your feet.",
  },
  { icon: Gem, title: "Quality materials", text: "Full-grain leathers, soft suedes and satin, finished by hand." },
  {
    icon: Truck,
    title: "Free delivery",
    text: `Free delivery across Pakistan on orders over ${formatPrice(threshold)}.`,
  },
  {
    icon: RotateCcw,
    title: "Easy returns",
    text: "Changed your mind? Exchange or return within 14 days, in store or online.",
  },
];

export async function WhyOrvi() {
  const reasons = reasonsFor((await getPublicSettings()).freeDeliveryThreshold);
  return (
    <section aria-labelledby="why-title" className="container-page py-20 lg:py-28">
      <SectionHeading id="why-title" eyebrow="Why Orvi" title="Made to Be Lived In" align="center" />
      <ul className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {reasons.map(({ icon: Icon, title, text }, i) => (
          <li key={title}>
            <Reveal delay={i * 0.08} className="h-full">
              <TiltCard className="rounded-[2rem]" glare={false} max={6} floatDelay={i * 0.7}>
                <div className="clay flex h-full flex-col items-center rounded-[2rem] bg-card p-8 text-center">
                  <span className="grid size-16 place-items-center rounded-2xl bg-navy text-gold shadow-soft">
                    <Icon className="size-7" aria-hidden />
                  </span>
                  <h3 className="mt-6 font-display text-lg">{title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{text}</p>
                </div>
              </TiltCard>
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  );
}
