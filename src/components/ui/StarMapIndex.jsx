import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { gsap, ScrollSmoother, ScrollTrigger } from '@/hooks/useGSAPSetup';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useScrollStore } from '@/stores/useScrollStore';
import { navigationSections, useNavigationSections } from '@/data/navigation';
import { pushMainAnchor } from '@/stores/useRouteStore';
import '@/styles/star-map.css';

// Fixed journey index along the left edge: eight chapters as numbered stations. The current chapter is lit; choosing another flies the camera
// there along the real scroll path, so the chapter waves play on the way.
const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
// Story chapters that belong to a section of another name.
const SECTION_OF = { portal: 'hero', departure: 'experience', works: 'work', finale: 'work', contact: 'transmission' };


const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
const SECTION_SELECTOR = navigationSections.filter(item => item.id !== 'hero').map(item => `#${item.id}`).join(', ');
const isTabbable = el => !el.closest('[inert]') && el.getAttribute('tabindex') !== '-1'
  && (el.checkVisibility ? el.checkVisibility({ visibilityProperty: true }) : el.getClientRects().length > 0);
// The chapter the next Tab stop waits in, when that chapter is still inert. Null lets the browser move focus.
const pendingChapter = (from) => {
  const start = from && from !== document.body ? from : null;
  for (const el of document.querySelectorAll(FOCUSABLE)) {
    if (start && (el === start || !(start.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING))) continue;
    if (isTabbable(el)) return null;
    const section = el.closest(SECTION_SELECTOR);
    if (section) return section;
  }
  return null;
};

export function StarMapIndex() {
  const { t } = useTranslation();
  const sections = useNavigationSections();
  const reduced = useReducedMotion();
  const flight = useRef(null);
  const route = useRef(null);
  const routeSmall = useRef(null);
  const chapter = useScrollStore(state => state.storyChapter);
  // The route fill follows scroll without re-rendering the index every frame.
  useEffect(() => {
    const draw = state => {
      const fill = `scaleY(${state.scrollProgress.toFixed(4)})`;
      if (route.current) route.current.style.transform = fill;
      if (routeSmall.current) routeSmall.current.style.transform = fill;
    };
    draw(useScrollStore.getState());
    return useScrollStore.subscribe(draw);
  }, []);
  useEffect(() => () => flight.current?.kill(), []);
  // Keys 1 to 8 fly to a chapter; "?" opens the key legend. Never while typing or with modifiers.
  const flyRef = useRef(null);
  useEffect(() => {
    const onKey = (event) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      if (document.querySelector('[data-language-gate], [data-preloader]')) return;
      if (event.key === 'Tab') {
        // Chapters still waiting off-screen are inert, so Tab would skip them. Fly there first.
        const inLayer = document.activeElement?.closest('dialog, [role="dialog"], [popover]');
        const section = event.shiftKey || inLayer ? null : pendingChapter(document.activeElement);
        if (section) { event.preventDefault(); flyRef.current(section.id); }
        return;
      }
      if (event.key === '?') { event.preventDefault(); document.getElementById('key-legend')?.togglePopover(); return; }
      const index = Number(event.key) - 1;
      if (Number.isInteger(index) && index >= 0 && index < sections.length) {
        event.preventDefault();
        document.getElementById('key-legend')?.hidePopover?.();
        flyRef.current(sections[index].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sections]);
  const active = Math.max(0, sections.findIndex(section => section.id === (SECTION_OF[chapter] ?? chapter)));
  // Out of the way while the Hero and the portal dive own the frame.
  const shown = chapter !== 'hero' && chapter !== 'portal';

  const fly = (id) => {
    const target = document.getElementById(id);
    if (!target) return;
    const smoother = ScrollSmoother.get();
    const y = gsap.utils.clamp(0, ScrollTrigger.maxScroll(window), smoother ? smoother.offset(target, 'top top') : target.getBoundingClientRect().top + window.scrollY);
    useScrollStore.getState().setStoryManual(false);
    if (location.hash !== `#${id}`) pushMainAnchor(id);
    flight.current?.kill();
    const land = () => {
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    };
    const from = smoother ? smoother.scrollTop() : window.scrollY;
    if (reduced || !smoother) {
      if (smoother) smoother.scrollTop(y);
      else window.scrollTo(0, y);
      requestAnimationFrame(land);
      return;
    }
    // Longer journeys take longer, but never long enough to feel like a wait.
    const duration = gsap.utils.clamp(0.9, 2.4, Math.abs(y - from) / window.innerHeight * 0.18);
    flight.current = gsap.to(smoother, { scrollTop: y, duration, ease: 'power2.inOut', onComplete: land });
  };

  useEffect(() => { flyRef.current = fly; });
  // The legend takes focus while open and gives it back to where the reader was.
  useEffect(() => {
    const legend = document.getElementById('key-legend');
    if (!legend) return;
    let returnTo = null;
    const onToggle = (event) => {
      if (event.newState === 'open') {
        returnTo = document.activeElement;
        legend.focus({ preventScroll: true });
      } else if (returnTo?.isConnected) {
        returnTo.focus({ preventScroll: true });
        returnTo = null;
      }
    };
    legend.addEventListener('toggle', onToggle);
    return () => legend.removeEventListener('toggle', onToggle);
  }, []);
  return (<>
    <aside id="key-legend" popover="auto" role="dialog" tabIndex={-1} aria-labelledby="key-legend-title"
      className="fixed inset-x-4 top-1/2 m-auto max-w-sm outline-none -translate-y-1/2 rounded-sm border border-white/15 bg-(--bg-void) p-6 text-(--text-primary) backdrop:bg-black/50">
      <div className="flex items-start justify-between gap-4">
        <h2 id="key-legend-title" className="font-serif text-xl font-light italic">{t('keys.title')}</h2>
        <button type="button" popoverTarget="key-legend" popoverTargetAction="hide"
          className="-mt-2 -mr-2 inline-flex min-h-11 min-w-11 items-center justify-center font-mono text-sm text-(--text-secondary) hover:text-white focus-visible:outline-2 focus-visible:outline-white">{t('keys.close')}</button>
      </div>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-5 gap-y-3 font-body text-sm text-(--text-secondary)">
        {['chapters', 'escape', 'legend'].map(row => <div key={row} className="contents">
          <dt className="font-mono text-(--text-primary)">{t(`keys.${row}.key`)}</dt>
          <dd>{t(`keys.${row}.text`)}</dd>
        </div>)}
      </dl>
    </aside>
    {/* Phones: the same eight stations as a quiet thread of stars on the right edge. Navigation stays in the menu. */}
    <div aria-hidden="true" data-star-map-compact
      className={`pointer-events-none fixed right-[max(0.375rem,env(safe-area-inset-right))] top-1/2 z-[60] -translate-y-1/2 transition-opacity duration-700 lg:hidden ${shown ? 'opacity-100' : 'opacity-0'}`}>
      <span className="absolute top-1 bottom-1 left-1/2 w-px -translate-x-1/2 bg-white/10">
        <span ref={routeSmall} className="absolute inset-0 origin-top scale-y-0 bg-[var(--accent-amber,#F2A65A)] opacity-60" />
      </span>
      <ol className="relative flex flex-col items-center gap-3">
        {NUMERALS.map((numeral, index) => <li key={numeral} className="grid size-2.5 place-items-center">
          <span className={`rounded-full transition-all duration-500 ${index === active ? 'size-2 bg-[var(--accent-amber,#F2A65A)] shadow-[0_0_8px_var(--accent-amber,#F2A65A)]' : 'size-1 bg-white/40'}`} />
        </li>)}
      </ol>
    </div>
    <nav aria-label={t('starMap.label')} data-star-map
      className={`fixed left-[max(0.75rem,env(safe-area-inset-left))] top-1/2 z-[60] hidden -translate-y-1/2 transition-opacity duration-700 pointer-events-none lg:block ${shown ? 'opacity-100' : 'opacity-0'}`}
      inert={!shown}>
      <div className="relative">
      {/* The route line, filled to the journey's progress. */}
      <span aria-hidden="true" className="absolute top-3 bottom-3 left-[0.6875rem] w-px bg-white/10">
        <span ref={route} className="absolute inset-0 origin-top scale-y-0 bg-[var(--accent-amber,#F2A65A)] opacity-70" />
      </span>
      <ol className="relative flex flex-col gap-1">
        {sections.map((section, index) => {
          const current = index === active;
          const name = t(`nav.${section.key}`);
          return (
            <li key={section.id}>
              <button type="button" onClick={() => fly(section.id)} aria-current={current ? 'step' : undefined}
                aria-label={t('starMap.jump', { index: NUMERALS[index], name })}
                className="group pointer-events-auto relative flex min-h-8 items-center gap-3 rounded-sm py-1 pr-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                <span aria-hidden="true" className={`relative z-10 grid size-[1.375rem] place-items-center rounded-full border bg-(--bg-void) transition-colors duration-500 ${current ? 'border-[var(--accent-amber,#F2A65A)]' : 'border-white/15 group-hover:border-white/50'}`}>
                  <span className={`size-1.5 rounded-full transition-all duration-500 ${current ? 'bg-[var(--accent-amber,#F2A65A)] shadow-[0_0_10px_var(--accent-amber,#F2A65A)]' : 'bg-white/30 group-hover:bg-white/70'}`} />
                </span>
                <span aria-hidden="true" className={`w-6 font-mono text-sm tracking-[0.2em] transition-colors duration-500 ${current ? 'text-white' : 'text-white/75 group-hover:text-white'}`}>{NUMERALS[index]}</span>
                {/* Names stay hidden over the reading column until hover or focus; the current one is named below the rail.
                    They float outside the button, so the rail never blocks clicks in a column beside it. */}
                <span aria-hidden="true"
                  className="star-map-label pointer-events-none absolute top-1/2 left-full flex w-max -translate-y-1/2 flex-col rounded-sm bg-(--bg-void)/85 px-2 py-1 leading-tight opacity-0 transition-[opacity,translate] duration-500 -translate-x-1 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100">
                  <span className="font-display text-sm font-semibold uppercase tracking-[0.14em] text-white">{name}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      </div>
      <p aria-hidden="true" className="mt-4 min-h-[2.75rem] w-20 pl-1 font-mono text-sm uppercase leading-snug tracking-[0.12em] text-white/85">{t(`nav.${sections[active].key}`)}</p>
    </nav>
  </>);
}
