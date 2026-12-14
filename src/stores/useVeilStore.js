import { create } from 'zustand';
import { navigateRoute, returnToWorks } from '@/stores/useRouteStore';

// A dark veil covers the swap between the sky and a case study reader, so the heavy
// unmount/mount (WebGL scene, ScrollSmoother) happens out of sight instead of as a stall.
// Phases: idle -> in (fading up) -> hold (route swapped, waiting for the page) -> out -> idle.
export const VEIL_IN_MS = 420;
export const VEIL_OUT_MS = 650;
const HOLD_LIMIT_MS = 4000;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let timer = 0;
let guard = 0;

export const useVeilStore = create(() => ({ phase: 'idle', label: null, kicker: null }));

function cover(label, kicker, swap) {
  clearTimeout(timer); clearTimeout(guard);
  useVeilStore.setState({ phase: 'in', label, kicker });
  timer = setTimeout(() => {
    useVeilStore.setState({ phase: 'hold' });
    swap();
    // Never leave the visitor behind the veil if the next page never reports ready.
    guard = setTimeout(revealVeil, HOLD_LIMIT_MS);
  }, reduced() ? 0 : VEIL_IN_MS);
}

export function veilTo(event, href, label, kicker) {
  if (event && (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
  event?.preventDefault();
  if (useVeilStore.getState().phase !== 'idle') return;
  cover(label, kicker, () => navigateRoute(null, href));
}

export function veilBack() {
  if (useVeilStore.getState().phase !== 'idle') return;
  cover(null, null, returnToWorks);
}

/** The page that was swapped in calls this once it has painted. */
export function revealVeil() {
  if (useVeilStore.getState().phase !== 'hold') return;
  clearTimeout(guard); clearTimeout(timer);
  useVeilStore.setState({ phase: 'out' });
  timer = setTimeout(() => useVeilStore.setState({ phase: 'idle', label: null, kicker: null }), reduced() ? 0 : VEIL_OUT_MS);
}
