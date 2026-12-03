// Generates brand-styled placeholder product art (SVG) into public/images/products.
// Run: node scripts/generate-placeholders.mjs
// Replace these files with real product photography when available (see README).
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
// Node 22.18+ strips TypeScript types natively, so the seed catalogue is the single source of truth.
import { seedProducts as products } from "../src/db/seed-data.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public", "images", "products");
mkdirSync(outDir, { recursive: true });

const C = {
  navy: "#1C2635",
  midnight: "#121A26",
  gold: "#C8A45D",
  ivory: "#FAF7F1",
  sand: "#EFE8DC",
};

/** Darken/lighten a hex colour by mixing with black/white. */
function mix(hex, target, amount) {
  const n = (h) => parseInt(h, 16);
  const [r, g, b] = [n(hex.slice(1, 3)), n(hex.slice(3, 5)), n(hex.slice(5, 7))];
  const t = target === "white" ? 255 : 0;
  const m = (v) =>
    Math.round(v + (t - v) * amount)
      .toString(16)
      .padStart(2, "0");
  return `#${m(r)}${m(g)}${m(b)}`;
}

// Side-profile shoe illustrations drawn on an 800×800 canvas, toe pointing right.
const shoes = {
  sneakers: (c) => {
    const dark = mix(c, "black", 0.35);
    return `
    <path d="M150 522 C150 468 168 432 204 420 L300 396 C332 388 350 362 372 332 L398 318 C420 310 442 318 454 336 L502 402 C544 432 602 442 642 462 C666 474 674 496 670 522 Z" fill="${c}" stroke="${dark}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M520 420 C560 438 610 448 642 462 C666 474 674 496 670 522 L560 522 C560 480 545 445 520 420 Z" fill="${mix(c, "black", 0.12)}"/>
    <path d="M204 420 C190 440 182 470 184 522" stroke="${dark}" stroke-width="3" fill="none"/>
    <path d="M372 332 L398 318 C420 310 442 318 454 336 L470 358 C440 352 410 352 382 362 Z" fill="${mix(c, "black", 0.2)}"/>
    <g stroke="${C.ivory}" stroke-width="7" stroke-linecap="round"><path d="M410 376 L446 360"/><path d="M432 398 L470 382"/><path d="M454 420 L492 404"/></g>
    <path d="M214 486 C320 506 452 496 604 470" stroke="${C.gold}" stroke-width="8" fill="none" stroke-linecap="round"/>
    <path d="M140 522 L672 522 L674 538 C674 556 660 566 640 566 L168 566 C150 566 140 556 140 540 Z" fill="${C.ivory}" stroke="${dark}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M150 548 L664 548" stroke="${mix(C.sand, "black", 0.12)}" stroke-width="3"/>`;
  },
  heels: (c) => {
    const dark = mix(c, "black", 0.35);
    return `
    <path d="M206 640 L224 640 L240 520 L196 500 Z" fill="${dark}"/>
    <path d="M196 426 C180 430 172 468 186 504 L238 520 C282 554 344 580 432 582 L640 582 C660 582 668 574 666 562 C662 548 640 542 592 544 C502 546 402 538 342 502 C282 466 232 428 196 426 Z" fill="${c}" stroke="${dark}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M200 432 C250 470 300 500 372 520 C440 536 520 540 600 544" stroke="${mix(c, "white", 0.25)}" stroke-width="3" fill="none"/>
    <path d="M430 582 L642 582" stroke="${C.gold}" stroke-width="6" stroke-linecap="round"/>
    <circle cx="214" cy="452" r="7" fill="${C.gold}"/>`;
  },
  boots: (c) => {
    const dark = mix(c, "black", 0.35);
    return `
    <path d="M250 262 L392 262 L396 440 C432 466 520 478 600 492 C646 500 666 520 662 546 L250 546 Z" fill="${c}" stroke="${dark}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M300 290 L340 290 L346 448 L300 448 Z" fill="${mix(c, "black", 0.22)}"/>
    <path d="M250 262 L392 262" stroke="${C.gold}" stroke-width="6"/>
    <path d="M246 546 L664 546 L664 562 C664 572 656 578 644 578 L320 578 L320 600 L246 600 Z" fill="${C.midnight}"/>
    <path d="M270 520 C380 520 480 520 640 524" stroke="${mix(c, "white", 0.3)}" stroke-width="2" stroke-dasharray="6 8" fill="none"/>`;
  },
  loafers: (c) => {
    const dark = mix(c, "black", 0.35);
    return `
    <path d="M170 530 C164 486 186 462 228 458 L332 452 C382 450 422 440 462 446 C542 456 612 472 652 496 C670 508 672 522 668 534 Z" fill="${c}" stroke="${dark}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M430 448 C480 452 530 462 560 478 C540 500 470 506 420 496 Z" fill="${mix(c, "white", 0.12)}" stroke="${dark}" stroke-width="3"/>
    <path d="M390 470 L470 470" stroke="${C.gold}" stroke-width="10" stroke-linecap="round"/>
    <circle cx="430" cy="470" r="9" fill="${C.ivory}" stroke="${C.gold}" stroke-width="4"/>
    <path d="M228 458 C250 470 300 476 360 470" stroke="${dark}" stroke-width="3" fill="none"/>
    <path d="M160 530 L672 530 L672 544 C672 556 662 562 648 562 L250 562 L250 578 L170 578 C162 578 160 570 160 560 Z" fill="${mix(c, "black", 0.5)}"/>`;
  },
  sandals: (c) => {
    const dark = mix(c, "black", 0.35);
    return `
    <path d="M150 540 C150 524 170 516 200 516 L632 516 C662 516 674 530 672 546 C670 560 652 566 632 566 L190 566 C164 566 150 556 150 540 Z" fill="${C.sand}" stroke="${mix(C.sand, "black", 0.35)}" stroke-width="4"/>
    <path d="M152 552 L670 552" stroke="${mix(C.sand, "black", 0.18)}" stroke-width="3"/>
    <g fill="none" stroke="${c}" stroke-width="22" stroke-linecap="round">
      <path d="M430 516 C452 430 560 430 584 516"/>
      <path d="M330 516 C350 446 430 440 452 492"/>
      <path d="M206 516 C196 444 236 410 290 418"/>
    </g>
    <g fill="none" stroke="${dark}" stroke-width="3"><path d="M430 516 C452 430 560 430 584 516"/></g>
    <circle cx="290" cy="418" r="10" fill="${C.gold}"/>`;
  },
  kids: (c) => {
    const dark = mix(c, "black", 0.35);
    return `
    <g transform="translate(400 470) scale(0.92) translate(-400 -470)">
    <path d="M190 522 C186 460 212 420 262 410 L350 396 C380 390 400 370 420 352 C450 330 492 340 510 372 L548 424 C590 446 640 460 652 490 C660 506 660 516 656 522 Z" fill="${c}" stroke="${dark}" stroke-width="4" stroke-linejoin="round"/>
    <rect x="386" y="404" width="150" height="34" rx="17" transform="rotate(-14 460 420)" fill="${C.ivory}" stroke="${dark}" stroke-width="3"/>
    <circle cx="282" cy="468" r="14" fill="none" stroke="${C.gold}" stroke-width="6"/>
    <path d="M308 468 L380 466" stroke="${C.gold}" stroke-width="6" stroke-linecap="round"/>
    <path d="M178 522 L662 522 L662 540 C662 560 648 572 626 572 L210 572 C190 572 178 560 178 544 Z" fill="${C.ivory}" stroke="${dark}" stroke-width="4"/>
    </g>`;
  },
};

/** One product image. view: 0 = hero, 1 = mirrored on navy, 2 = close-up detail. */
function render(category, colour, view) {
  const art = shoes[category](colour);
  const onNavy = view === 1;
  const bgA = onNavy ? C.navy : view === 2 ? C.ivory : C.sand;
  const bgB = onNavy ? C.midnight : view === 2 ? C.sand : C.ivory;
  const transform =
    view === 1
      ? "translate(800 0) scale(-1 1)"
      : view === 2
        ? "translate(400 450) scale(1.3) translate(-430 -470)"
        : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800">
  <defs>
    <radialGradient id="bg" cx="50%" cy="42%" r="75%">
      <stop offset="0%" stop-color="${bgB}"/><stop offset="100%" stop-color="${bgA}"/>
    </radialGradient>
    <radialGradient id="shadow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${C.midnight}" stop-opacity="${onNavy ? 0.55 : 0.22}"/>
      <stop offset="100%" stop-color="${C.midnight}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="800" height="800" fill="url(#bg)"/>
  ${view === 2 ? "" : `<path d="M180 700 L180 330 A220 220 0 0 1 620 330 L620 700" fill="none" stroke="${C.gold}" stroke-opacity="${onNavy ? 0.5 : 0.35}" stroke-width="2"/>`}
  <ellipse cx="400" cy="${category === "heels" || category === "boots" ? 660 : 610}" rx="290" ry="26" fill="url(#shadow)"/>
  <g transform="${transform}">${art}</g>
</svg>`;
}

let count = 0;
for (const p of products) {
  for (let v = 0; v < 3; v++) {
    writeFileSync(join(outDir, `${p.slug}-${v + 1}.svg`), render(p.category, p.colors[0].hex, v));
    count++;
  }
}
console.log(`Wrote ${count} placeholder images to public/images/products`);
