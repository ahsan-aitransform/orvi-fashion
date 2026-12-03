"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ZoomIn } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePointerFine } from "@/hooks/use-pointer-fine";

/**
 * Image gallery: crossfading main image, thumbnail rail, and hover zoom that follows the cursor
 * (transform-origin + scale only). Touch devices tap to toggle zoom.
 */
export function ProductGallery({
  images,
  name,
  imageRef,
}: {
  images: string[];
  name: string;
  imageRef?: React.Ref<HTMLDivElement>;
}) {
  const [active, setActive] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [origin, setOrigin] = useState("50% 50%");
  const fine = usePointerFine();
  const frame = useRef<HTMLDivElement>(null);

  function onMove(e: React.PointerEvent) {
    const r = frame.current!.getBoundingClientRect();
    setOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
  }

  return (
    <div className="flex flex-col-reverse gap-4 md:flex-row">
      <div role="tablist" aria-label="Product images" className="flex gap-3 md:flex-col">
        {images.map((src, i) => (
          <button
            key={src}
            type="button"
            role="tab"
            aria-selected={active === i}
            aria-label={`View image ${i + 1} of ${images.length}`}
            onClick={() => setActive(i)}
            className={cn(
              "relative size-20 overflow-hidden rounded-2xl border-2 transition-all md:size-24",
              active === i ? "border-gold shadow-soft" : "border-transparent opacity-70 hover:opacity-100",
            )}
          >
            <Image src={src} alt="" fill sizes="96px" className="object-cover" />
          </button>
        ))}
      </div>

      {/* Wrapper takes the flexible width; the frame inside stays a true square (a stretched flex item
          became taller than wide, and object-cover then cropped the product's sides). */}
      <div className="min-w-0 flex-1 self-start">
        <div
          ref={frame}
          onPointerEnter={() => fine && setZoom(true)}
          onPointerLeave={() => fine && setZoom(false)}
          onPointerMove={fine ? onMove : undefined}
          onClick={(e) => {
            if (fine) return;
            onMove(e as unknown as React.PointerEvent);
            setZoom((z) => !z);
          }}
          className="relative aspect-square w-full cursor-zoom-in overflow-hidden rounded-[2rem] bg-card shadow-soft"
        >
          <div ref={imageRef} className="absolute inset-0">
            <AnimatePresence initial={false}>
              <motion.div
                key={images[active]}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.45 }}
                className="absolute inset-0"
              >
                <Image
                  src={images[active]}
                  alt={`${name}, view ${active + 1}`}
                  fill
                  priority={active === 0}
                  sizes="(min-width: 1024px) 50vw, 100vw"
                  style={{ transformOrigin: origin }}
                  className={cn("object-contain transition-transform duration-300 ease-out", zoom && "scale-[1.9]")}
                />
              </motion.div>
            </AnimatePresence>
          </div>
          <span className="pointer-events-none absolute right-4 bottom-4 flex items-center gap-1.5 rounded-full bg-background/85 px-3 py-1.5 text-xs backdrop-blur">
            <ZoomIn className="size-3.5" aria-hidden /> {fine ? "Hover to zoom" : "Tap to zoom"}
          </span>
        </div>
      </div>
    </div>
  );
}
