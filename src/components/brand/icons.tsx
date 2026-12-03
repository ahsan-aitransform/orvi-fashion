import type { SVGProps } from "react";
import type { Category } from "@/types/product";

type IconProps = SVGProps<SVGSVGElement>;

// Social icons (lucide-react v1 no longer ships brand marks).
export function InstagramIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden {...props}>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  );
}
export function FacebookIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.3H7.9v3h2.6V21h3Z" />
    </svg>
  );
}
export function TikTokIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      <path d="M16.6 3c.3 2.2 1.6 3.6 3.9 3.8v2.6c-1.4.1-2.7-.3-3.9-1.1v5.9c0 3.6-2.7 5.8-5.8 5.8-3.3 0-5.6-2.5-5.6-5.6 0-3.4 2.9-5.9 6.5-5.4v2.8c-1.6-.4-3.6.5-3.6 2.6 0 1.6 1.2 2.8 2.8 2.8 1.7 0 2.9-1.1 2.9-3.2V3h2.8Z" />
    </svg>
  );
}

// Category line icons drawn to match the "Shop by Category" tiles: navy line + gold accent.
const base = {
  viewBox: "0 0 64 64",
  fill: "none",
  strokeWidth: 2.4,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;
const accent = "stroke-gold";

export function CategoryIcon({ category, ...props }: IconProps & { category: Category }) {
  switch (category) {
    case "sneakers":
      return (
        <svg {...base} stroke="currentColor" aria-hidden {...props}>
          <path d="M8 42 C8 36 10 33 14 32 L24 30 C27 29 29 26 31 23 C33 21 36 22 37 24 L41 30 C45 33 51 34 55 37 C57 38 57 40 57 42 Z" />
          <path d="M7 47 L57 47" />
          <path d="M30 26 L33 23 M33 28 L36 25" />
          <path d="M14 39 C26 41 38 40 52 37" className={accent} />
        </svg>
      );
    case "heels":
      return (
        <svg {...base} stroke="currentColor" aria-hidden {...props}>
          <path d="M18 24 C14 24 13 29 15 32 L20 34 C26 40 34 44 44 44 L54 44 C56 44 56 41 54 40 C50 39 44 39 38 37 C30 34 24 26 18 24 Z" />
          <path d="M16 30 L17 48" className={accent} />
        </svg>
      );
    case "boots":
      return (
        <svg {...base} stroke="currentColor" aria-hidden {...props}>
          <path d="M22 12 L34 12 L34 38 C38 41 46 42 50 44 C53 45 54 48 54 50 L22 50 Z" />
          <path d="M22 54 L54 54" />
          <path d="M25 18 L31 18 M25 22 L31 22" className={accent} />
        </svg>
      );
    case "loafers":
      return (
        <svg {...base} stroke="currentColor" aria-hidden {...props}>
          <path d="M10 42 C10 37 13 35 18 35 L30 34 C36 33 42 34 48 36 C53 38 56 40 56 42 Z" />
          <path d="M9 46 L56 46" />
          <path d="M34 35 C37 38 41 38 44 36" className={accent} />
        </svg>
      );
    case "sandals":
      return (
        <svg {...base} stroke="currentColor" aria-hidden {...props}>
          <path d="M10 44 L54 44 C56 44 56 48 54 48 L12 48 C9 48 9 44 10 44 Z" />
          <path d="M16 44 C16 38 18 34 22 34" />
          <path d="M26 44 C27 37 31 33 36 34 M34 44 C35 37 39 33 44 34" className={accent} />
        </svg>
      );
    case "kids":
      return (
        <svg {...base} stroke="currentColor" aria-hidden {...props}>
          <path d="M14 42 C14 36 17 33 21 32 L28 31 C31 28 33 24 37 24 C40 24 42 27 43 30 C47 32 51 34 52 38 L52 42 Z" />
          <path d="M13 46 L52 46" />
          <circle cx="24" cy="38" r="2" className={accent} />
          <path d="M37 31 L44 31" className={accent} />
        </svg>
      );
    default:
      // Categories added in the admin get a generic shoe-box mark.
      return (
        <svg {...base} stroke="currentColor" aria-hidden {...props}>
          <path d="M12 26 L32 18 L52 26 L52 44 L32 52 L12 44 Z" />
          <path d="M12 26 L32 34 L52 26 M32 34 L32 52" />
          <path d="M22 22 L42 30" className={accent} />
        </svg>
      );
  }
}
