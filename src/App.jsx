import { Fragment, lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { gsap, ScrollTrigger, ScrollSmoother, useGSAPSetup } from '@/hooks/useGSAPSetup';
import { useSmoothScroll } from '@/hooks/useSmoothScroll';
import { useChapterReveal } from '@/hooks/useChapterReveal';
import { useScrollProgress } from '@/3d/hooks/useScrollProgress';
import { useLoadingStore } from '@/stores/useLoadingStore';
import { useScrollStore } from '@/stores/useScrollStore';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { portalProgress } from '@/3d/utils/portal';
import { createWorksLayout } from '@/3d/utils/worksOrbit';
import { caseOf, useRouteStore } from '@/stores/useRouteStore';
import CaseStudy from '@/components/pages/CaseStudy';
import { RouteVeil } from '@/components/ui/RouteVeil';
import { revealVeil, veilBack } from '@/stores/useVeilStore';

import Preloader from '@/components/Preloader';
import LanguageGate from '@/components/LanguageGate';
import Cursor from '@/components/Cursor';
import { Nav } from '@/components/layout/Nav';
import { MenuOverlay } from '@/components/layout/MenuOverlay';
import Hero from '@/components/Hero';
import About from '@/components/About';
import Work from '@/components/Work';
import Skills from '@/components/sections/Skills';
import Education from '@/components/Education';
import Achievements from '@/components/sections/Achievements';
import Experience from '@/components/sections/Experience';
import Contact from '@/components/sections/Contact';
import Footer from '@/components/Footer';
import { ConstellationCredits } from '@/components/ui/ConstellationCredits';
import { revealWithin } from '@/lib/textReveal';
import { loadMode, useModeStore } from '@/stores/useModeStore';
import { StarMapIndex } from '@/components/ui/StarMapIndex';

const SkillsSymbols = lazy(() => import('@/3d/components/SkillsSymbols').then((module) => ({ default: module.SkillsSymbols })));
const StoryMeteor = lazy(() => import('@/3d/components/StoryMeteor').then((module) => ({ default: module.StoryMeteor })));
const PortraitStars = lazy(() => import('@/3d/components/PortraitStars').then((module) => ({ default: module.PortraitStars })));
const WorksConstellations = lazy(() => import('@/3d/components/WorksConstellations').then((module) => ({ default: module.WorksConstellations })));
const GalaxyScene = lazy(() => import('@/3d/GalaxyScene').then((module) => ({ default: module.GalaxyScene })));

// The Video Editor mode: its chapters replace the ones below the Hero, its world covers the sky.
const VideoChapters = lazy(() => loadMode('video').then(module => ({ default: module.VideoChapters })));
const VideoWorld = lazy(() => loadMode('video').then(module => ({ default: module.VideoWorld })));
// Past this point of the crossing the world fills the frame and the sky can rest.
const WORLD_COVERS = 0.66;

function Portfolio({ restore }) {
  const root = useRef(null);
  const reading = useRef(null);
  const arrived = useRef(null);
  const skillsStage = useRef(null);
  const meteorLayout = useRef(null);
  const portrait = useRef({ intent: 0 });
  const opening = useRef({ active: false, reveal: 0 });
  const [worksLayout] = useState(() => ({ current: createWorksLayout() }));
  const captureMeteorLayout = useCallback(layout => { meteorLayout.current = layout; }, []);
  const [educationStages] = useState(() => ({ saigonUniversity: { current: null }, greenAcademy: { current: null }, arenaMultimedia: { current: null } }));
  const { i18n } = useTranslation();
  const reduced = useReducedMotion();
  const fallback = useScrollStore(state => state.sceneFallback);
  const staticMotion = reduced || fallback;
  const mode = useModeStore(state => state.mode);
  const video = mode === 'video';
  const [worldReady, setWorldReady] = useState(false);
  const [chaptersReady, setChaptersReady] = useState(false);
  const covered = useScrollStore(state => portalProgress(state.storyChapter, state.chapterProgress, staticMotion) >= WORLD_COVERS);
  const loading = useLoadingStore((state) => state.isLoading);
  const setLoading = useLoadingStore((state) => state.setLoading);
  // Fresh visits open on the language gate; its chosen star hands off to the preloader.
  const [gate, setGate] = useState(() => (useLoadingStore.getState().isLoading ? 'open' : 'done'));
  const arriveGate = useCallback(() => setGate(state => state === 'open' ? 'handoff' : state), []);
  const closeGate = useCallback(() => {
    setGate('done');
    const focused = document.activeElement;
    // Start from the top of the page like a fresh load, so the first Tab reaches the skip link and the header.
    if (focused?.closest('[data-language-gate]')) focused.blur();
  }, []);

  useSmoothScroll({ scope: root, paused: loading });
  useChapterReveal({ scope: root, disabled: staticMotion || video });
  const progress = useScrollProgress({ scope: root, story: true, locale: `${i18n.resolvedLanguage}:${mode}`, ready: !loading && (!video || chaptersReady), initialPosition: restore, historyManaged: true, staticMotion });

  useGSAPSetup(() => {
    // Only once per visit to a place: a later switch of mode must not send the reader back.
    if (loading || !restore || arrived.current === restore || video && !chaptersReady) return;
    let active = true;
    let frame;
    let tries = 0;
    const cancel = () => { active = false; cancelAnimationFrame(frame); };
    const inputs = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
    inputs.forEach(type => window.addEventListener(type, cancel, { passive: true }));
    const settle = () => {
      if (!active) return;
      if ((!progress.current || !document.querySelector('canvas') && !useScrollStore.getState().sceneFallback) && tries++ < 120) {
        frame = requestAnimationFrame(settle);
        return;
      }
      ScrollTrigger.refresh();
      progress.current?.seek(restore.chapter, restore.p, false);
      const trigger = ScrollSmoother.get()?.scrollTrigger;
      if (trigger) {
        trigger.update();
        const scrub = trigger.getTween();
        if (typeof scrub?.progress === 'function') scrub.progress(1).pause();
        trigger.animation.progress(trigger.progress);
      }
      frame = requestAnimationFrame(() => {
        const focus = () => {
          if (!active) return;
          // Projection is published after the restored camera pose has rendered.
          if (!video && restore.chapter === 'works' && !useScrollStore.getState().sceneFallback
            && !worksLayout.current.ready && tries++ < 120) { frame = requestAnimationFrame(focus); return; }
          const target = document.getElementById(restore.chapter === 'works' ? 'work-target-edura'
            : restore.chapter === 'contact' ? 'transmission' : restore.chapter);
          target?.setAttribute('tabindex', target.matches('button,a') ? '0' : '-1');
          target?.focus({ preventScroll: true });
          arrived.current = restore;
          // The sky is back in place under the route veil: open it.
          requestAnimationFrame(revealVeil);
        };
        focus();
      });
    };
    document.fonts.ready.then(() => { if (active) frame = requestAnimationFrame(settle); });
    return () => { cancel(); inputs.forEach(type => window.removeEventListener(type, cancel)); };
  }, { scope: root, dependencies: [loading, restore, video, chaptersReady], revertOnUpdate: true });

  useGSAPSetup(() => {
    const stage = reading.current;
    gsap.set(stage, { autoAlpha: 0 });
    const opacity = gsap.quickSetter(stage, 'opacity');
    const visibility = gsap.quickSetter(stage, 'visibility');
    let previous;
    const draw = () => {
      const state = useScrollStore.getState();
      // The estate is already around the reader when its first chapter scrolls in.
      const settled = portalProgress(state.storyChapter, state.chapterProgress, staticMotion) >= (video ? WORLD_COVERS : 1);
      if (settled === previous) return;
      previous = settled;
      // Publish the readable DOM immediately with inert, before native focus runs.
      opacity(settled ? 1 : 0);
      visibility(settled ? 'visible' : 'hidden');
      stage.inert = !settled;
      stage.setAttribute('aria-hidden', settled ? 'false' : 'true');
    };
    draw();
    return useScrollStore.subscribe(draw);
  }, { scope: root, dependencies: [staticMotion, video], revertOnUpdate: true });

  // Headings and body copy born from starlight, signal-decoded labels, wired by data-reveal.
  useGSAPSetup((context, contextSafe) => {
    if (loading || staticMotion || video && !chaptersReady) return;
    return revealWithin(reading.current, contextSafe);
  }, { scope: root, dependencies: [loading, staticMotion, i18n.resolvedLanguage, mode, chaptersReady], revertOnUpdate: true });

  useEffect(() => {
    document.body.classList.toggle('loading-lock', loading);
    return () => document.body.classList.remove('loading-lock');
  }, [loading]);

  // refresh triggers once intro done + fonts ready (layout shifts)
  useGSAPSetup(() => {
    // Route restore already refreshes before seeking; a delayed refresh replays its scrub.
    if (loading || restore) return;
    let active = true;
    const refresh = () => {
      if (active) ScrollTrigger.refresh();
    };
    document.fonts?.ready.then(refresh).catch(() => {});
    const timer = window.setTimeout(refresh, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, { scope: root, dependencies: [loading, restore], revertOnUpdate: true });

  return (
    <div ref={root} className="bg-transparent text-(--text-primary) min-h-screen font-sans">
      {loading && gate !== 'open' && <Preloader opening={opening} covered onComplete={() => setLoading(false)} />}
      {gate !== 'done' && <LanguageGate opening={opening} loading={loading} onArrive={arriveGate} onDone={closeGate} />}
      <Cursor />
      {!loading && <StarMapIndex />}

      <Suspense fallback={null}>
        <GalaxyScene story freezeAmbient={false} paused={video && worldReady && covered} opening={opening}>{quality => <>
          <SkillsSymbols anchor={skillsStage} educationAnchors={educationStages} />
          <StoryMeteor layout={meteorLayout} frozen={reduced} />
          <PortraitStars key={quality} layout={portrait} frozen={reduced} quality={quality} />
          <WorksConstellations frozen={reduced} quality={quality} layoutRef={worksLayout} />
        </>}</GalaxyScene>
      </Suspense>
      {video && !loading && <Suspense fallback={null}><VideoWorld covers={WORLD_COVERS} staticMotion={staticMotion} onReady={setWorldReady} /></Suspense>}
      <Hero active opening={opening} />

      <div id="smooth-wrapper" className="z-10">
        <main id="smooth-content" tabIndex={-1}>
          <section id="hero" aria-labelledby="hero-heading">
            <div data-story-chapter="hero" />
            <div data-story-chapter="portal" aria-hidden="true" className={staticMotion ? 'min-h-screen' : 'min-h-[400vh]'} />
          </section>
          {video ? <div key="video" ref={reading} data-story-content className="invisible">
            <Suspense fallback={null}><VideoChapters onReady={setChaptersReady} /></Suspense>
          </div> : <Fragment key="ux">
          <div data-story-chapter="about"><About portrait={portrait} /></div>
          <div ref={reading} data-story-content className="invisible">
            <div data-story-chapter="skills"><Skills stageRef={skillsStage} /></div>
            <div data-story-chapter="education"><Education /></div>
            <div data-story-chapter="achievements"><Achievements /></div>
            <div data-story-chapter="experience"><Experience onLayout={captureMeteorLayout} /></div>
            <div data-story-chapter="works"><Work layoutRef={worksLayout} /></div>
            <div data-story-chapter="finale" aria-hidden="true" className={staticMotion ? 'min-h-0' : 'min-h-[400vh]'} />
            <div data-story-chapter="contact"><Contact /></div>
            <Footer />
          </div>
          </Fragment>}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  const route = useRouteStore(state => state.path);
  const restore = useRouteStore(state => state.restore);
  const [menuOpen, setMenuOpen] = useState(false);
  const reader = caseOf(route);
  useEffect(() => {
    const previous = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    const sync = () => useRouteStore.getState().sync();
    const unsubscribe = useRouteStore.subscribe(() => setMenuOpen(false));
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    return () => {
      history.scrollRestoration = previous;
      unsubscribe();
      window.removeEventListener('popstate', sync);
      window.removeEventListener('hashchange', sync);
    };
  }, []);
  useGSAPSetup(() => {
    if (!reader) return;
    window.scrollTo(0, 0);
    const heading = document.getElementById('case-title');
    heading?.setAttribute('tabindex', '-1');
    heading?.focus({ preventScroll: true });
  }, { dependencies: [reader] });
  return <>
    <Nav reader={Boolean(reader)} menuOpen={menuOpen} onMenuClick={() => setMenuOpen(true)} />
    <MenuOverlay key={route} reader={Boolean(reader)} open={menuOpen} onClose={() => setMenuOpen(false)} />
    <ConstellationCredits />
    <RouteVeil />
    {reader ? <CaseStudy key={reader} id={reader} onReturn={veilBack} /> : <Portfolio restore={restore} />}
  </>;
}
