"use client";

import { useSyncExternalStore } from "react";

const query = "(prefers-reduced-motion: reduce)";

function subscribe(cb: () => void) {
  const mql = window.matchMedia(query);
  mql.addEventListener("change", cb);
  return () => mql.removeEventListener("change", cb);
}

/**
 * Hydration-safe replacement for Motion's `useReducedMotion`.
 * Returns false on the server and during hydration (so server and client markup match),
 * then the real preference immediately after. Motion's own hook reads the media query on the
 * first client render, which causes hydration mismatches for users with reduced motion enabled.
 */
export function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}
