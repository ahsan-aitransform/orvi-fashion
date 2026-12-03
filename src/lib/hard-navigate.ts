/**
 * Full page load, used after sign-in, sign-out and role changes. The client router keeps
 * prefetched routes (e.g. a proxy redirect to /login fetched while signed out) and keeps visited
 * routes mounted in the background, so a soft navigation could show the previous user's state.
 */
export function hardNavigate(path: string) {
  window.location.assign(path);
}
