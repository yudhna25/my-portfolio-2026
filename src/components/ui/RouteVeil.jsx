import { useVeilStore, VEIL_IN_MS, VEIL_OUT_MS } from '@/stores/useVeilStore';

// The veil between the sky and a case study: the void closes in, one star holds the
// centre while the next page is assembled, then the void opens onto it.
export function RouteVeil() {
  const phase = useVeilStore(state => state.phase);
  const label = useVeilStore(state => state.label);
  const kicker = useVeilStore(state => state.kicker);
  const shown = phase === 'in' || phase === 'hold';
  return <div data-route-veil={phase} aria-hidden="true"
    className={`route-veil fixed inset-0 z-[9990] flex flex-col items-center justify-center bg-(--bg-void) ${phase === 'idle' ? 'pointer-events-none invisible' : ''}`}
    style={{ opacity: shown ? 1 : 0, transition: `opacity ${shown ? VEIL_IN_MS : VEIL_OUT_MS}ms cubic-bezier(.65,0,.35,1)` }}>
    <span className="route-veil-star" />
    {label && <span className="route-veil-text mt-10 flex flex-col items-center gap-3 px-6 text-center">
      {kicker && <span className="font-mono text-sm tracking-[0.2em] text-(--color-amber,#FFB25B) uppercase">{kicker}</span>}
      <span className="font-display text-[clamp(1.75rem,5vw,3.5rem)] leading-none font-bold tracking-[-0.04em] text-white/90">{label}</span>
    </span>}
  </div>;
}
