import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useGSAP } from '@gsap/react';
import { gsap, ScrollTrigger, ScrollSmoother } from '@/hooks/useGSAPSetup';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useScrollStore } from '@/stores/useScrollStore';
import { PORTFOLIO_DATA } from '@/data';
import { playRadioClick } from '@/lib/audioEngine';
import { EDURA_ROUTE, navigateRoute, pushMainAnchor } from '@/stores/useRouteStore';
import { ConstellationCreditButton } from '@/components/ui/ConstellationCredits';
import { finaleState } from '@/3d/utils/finale';
import { placeWorksPreview, WORKS_IDS } from '@/3d/utils/worksOrbit';
import { revealDust, revealStarlight } from '@/lib/textReveal';

const projects = PORTFOLIO_DATA.projects.map((project, index) => ({
  ...project, id: WORKS_IDS[index], key: ['eduraLms', 'verisApp', 'finshield', 'stellarOdyssey', 'kintra'][index],
}));
const focusRing = 'focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-4';

export default function Work({ layoutRef, nativeNavigation = false }) {
  const root = useRef(null);
  const section = useRef(null);
  const pointer = useRef('');
  const focusFrame = useRef(0);
  const closeTimer = useRef(0);
  const presentation = useRef(null);
  const { t, i18n } = useTranslation();
  // The open column swaps its overview for the project's voyage log, so its height barely changes.
  const [logFor, setLogFor] = useState(null);
  const reduced = useReducedMotion();
  const active = useScrollStore(state => state.storyChapter === 'works');
  const fallback = useScrollStore(state => state.sceneFallback) || !layoutRef;
  const selection = useScrollStore(state => state.worksSelection);
  const focus = useScrollStore(state => state.worksFocus);
  const hover = useScrollStore(state => state.worksHover);
  const finaleSelection = useScrollStore(state => state.storyChapter === 'finale' ? state.worksFinaleSelection : undefined);
  const interact = useScrollStore(state => state.setWorksInteraction);
  const clear = useScrollStore(state => state.clearWorksInteraction);
  // Without the sky there is no constellation to wake, so the static list always shows one project.
  const target = (finaleSelection === undefined ? selection ?? focus ?? hover : finaleSelection) ?? (fallback ? projects[0].id : undefined);
  const project = projects.find(item => item.id === target);
  const path = project ? `works.projects.${project.key}` : null;
  // A held selection is the open project: its picture clears out of its phenomenon (WorksConstellations).
  const open = Boolean(project) && selection === project.id && !fallback;
  const story = project && open ? t(`${path}.story`, { returnObjects: true, defaultValue: null }) : null;
  const log = open && logFor === target;
  const cancelClose = () => clearTimeout(closeTimer.current);
  const leave = () => {
    cancelClose();
    closeTimer.current = setTimeout(() => {
      const inside = root.current?.querySelector('[data-work-target]:hover,[data-work-content]:hover');
      const focused = document.activeElement?.closest('[data-work-target],[data-work-content]');
      if (!inside) interact('Hover', null);
      if (!root.current?.contains(focused)) interact('Focus', null);
    }, 180);
  };
  const dismiss = () => { setLogFor(null); cancelClose(); cancelAnimationFrame(focusFrame.current); root.current.focus({ preventScroll: true }); clear(); };
  // Stellar Odyssey is this very site: its only action sends the visitor back to first light.
  const voyageAgain = event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    playRadioClick();
    cancelClose(); clear();
    useScrollStore.getState().setStoryManual(false);
    pushMainAnchor('hero');
    const smoother = ScrollSmoother.get();
    if (smoother) smoother.scrollTop(0); else window.scrollTo(0, 0);
    if (event.detail === 0) document.getElementById('smooth-content')?.focus({ preventScroll: true });
  };
  const external = (href, label, onDark) => <a href={href} onClick={playRadioClick} target="_blank" rel="noopener noreferrer"
    aria-label={`${label} (${t('common.opensInNewTab')})`}
    className={`inline-flex min-h-11 min-w-11 items-center font-mono text-sm underline underline-offset-4 ${onDark ? 'text-(--color-amber,#FFB45A)' : 'text-white/70 decoration-white/25'} ${focusRing}`}>{label} <span aria-hidden="true" className="ml-2">↗</span></a>;
  const action = (item, open) => item.id === 'edura' ? null : item.id === 'finshield'
    ? <div className={`flex flex-wrap gap-x-4 ${open ? '' : `justify-center ${fallback ? '' : 'lg:justify-start'}`}`}>
      {external(item.link, t('works.openLive'), true)}{external(item.deck, t('works.pitchDeck'), false)}{external(item.repo, t('works.sourceCode'), false)}</div>
    : item.id === 'kintra'
    ? <div className={`flex flex-wrap gap-x-4 ${open ? '' : `justify-center ${fallback ? '' : 'lg:justify-start'}`}`}>
      {external(item.link, t('works.openPrototype'), true)}{item.caseStudy && external(item.caseStudy, t('works.caseStudyPrd'), false)}{external(item.repo, t('works.sourceCode'), false)}</div>
    : item.id === 'odyssey'
    ? <a href="/#hero" data-work-action onClick={voyageAgain}
      className={`inline-flex min-h-11 min-w-11 items-center font-mono ${open ? 'text-sm' : 'text-sm'} text-(--color-amber,#FFB45A) underline underline-offset-4 ${focusRing}`}>
      <span aria-hidden="true" className="mr-2">↺</span>{t('works.voyageAgain')}</a>
    : <p className={open ? 'min-h-11 py-3 font-mono text-sm text-white/55' : 'mt-4 font-mono text-sm leading-relaxed text-white/55'}>{t('works.comingSoon')}</p>;
  const focusProject = (event, id) => {
    cancelClose();
    if (['touch', 'pen'].includes(pointer.current) || !event.target.matches(':focus-visible')) return;
    cancelAnimationFrame(focusFrame.current);
    if (useScrollStore.getState().storyChapter !== 'works') {
      const element = event.target;
      // Native focus/Smoother focusin can seek after React's focus handler.
      focusFrame.current = requestAnimationFrame(() => {
        if (!element.isConnected || document.activeElement !== element) return;
        const smoother = ScrollSmoother.get();
        if (smoother) {
          smoother.scrollTop(smoother.offset(section.current, 'top top'));
          const trigger = smoother.scrollTrigger;
          // Finish the existing scrub too: its next tick must not undo the focus jump.
          if (trigger) {
            trigger.update();
            const scrub = trigger.getTween();
            if (typeof scrub?.progress === 'function') scrub.progress(1).pause();
            trigger.animation.progress(trigger.progress);
          }
        } else section.current.scrollIntoView({ block: 'start' });
      });
    }
    interact('Focus', id);
  };

  useEffect(() => {
    if (!active) { clearTimeout(closeTimer.current); interact('Hover', null); interact('Focus', null); }
    else {
      if (presentation.current) {
        const saved = presentation.current;
        interact('Selection', saved.selection); interact('Focus', saved.focus); interact('Hover', saved.hover);
        presentation.current = null;
        closeTimer.current = setTimeout(() => {
          if (!root.current?.querySelector('[data-work-target]:hover,[data-work-content]:hover')) interact('Hover', null);
          if (!root.current?.contains(document.activeElement?.closest('[data-work-target],[data-work-content]'))) interact('Focus', null);
        }, 180);
      }
      const focused = document.activeElement;
      if (focused?.matches('[data-work-target]:focus-visible')) interact('Focus', focused.dataset.workTarget);
    }
    return () => {
      const state = useScrollStore.getState();
      if (active && ['finale', 'contact'].includes(state.storyChapter) && !presentation.current) {
        presentation.current = { selection: state.worksSelection, focus: state.worksFocus, hover: state.worksHover };
      }
      clearTimeout(closeTimer.current); interact('Hover', null); interact('Focus', null);
    };
  }, [active, interact]);

  useGSAP(() => {
    // Keep DOM order inside main; the existing story producer supplies visible scroll.
    let height = section.current.getBoundingClientRect().height;
    const transition = section.current.closest('[data-story-chapter]')?.nextElementSibling;
    let finaleHeight = transition?.getBoundingClientRect().height ?? 0;
    const phase = {};
    gsap.set(root.current, { opacity: 1, visibility: 'visible', y: 0 });
    const shift = gsap.quickSetter(root.current, 'y', 'px');
    const opacity = gsap.quickSetter(root.current, 'opacity');
    const visibility = gsap.quickSetter(root.current, 'visibility');
    const draw = () => {
      const state = useScrollStore.getState();
      const ending = state.storyChapter === 'finale';
      finaleState(reduced ? 1 : state.chapterProgress, phase);
      const next = state.storyChapter === 'works' ? state.chapterProgress * height
        : ending ? height + state.chapterProgress * finaleHeight + (phase.label - 1) * 16 : 0;
      shift(next);
      opacity(ending ? phase.label : 1);
      visibility(ending && phase.label === 0 ? 'hidden' : 'visible');
      root.current.inert = ending;
    };
    const measure = () => { height = section.current.getBoundingClientRect().height; finaleHeight = transition?.getBoundingClientRect().height ?? 0; draw(); };
    const observer = new ResizeObserver(measure);
    observer.observe(section.current);
    if (transition) observer.observe(transition);
    const unsubscribe = useScrollStore.subscribe(draw);
    draw();
    return () => { cancelAnimationFrame(focusFrame.current); unsubscribe(); observer.disconnect(); };
  }, { scope: section, dependencies: [reduced], revertOnUpdate: true });

  useGSAP(() => {
    const buttons = [...root.current.querySelectorAll('[data-work-target]')];
    const preview = root.current.querySelector('[data-work-preview]');
    if (fallback) {
      gsap.set([...buttons, preview], { clearProps: 'transform,width,height' });
      buttons.forEach(button => { button.classList.remove('sr-only'); button.hidden = false; });
      return;
    }
    const data = layoutRef.current;
    const setters = buttons.map(button => ({ x: gsap.quickSetter(button, 'x', 'px'), y: gsap.quickSetter(button, 'y', 'px'),
      width: gsap.quickSetter(button, 'width', 'px'), height: gsap.quickSetter(button, 'height', 'px') }));
    const previewX = gsap.quickSetter(preview, 'x', 'px'), previewY = gsap.quickSetter(preview, 'y', 'px');
    const position = { x: 0, y: 0 };
    let measuredWidth = 0, measuredHeight = 0;
    const draw = () => {
      const rect = root.current.getBoundingClientRect();
      for (let i = 0; i < buttons.length; i++) {
        const button = buttons[i], box = data.figures[i];
        // Native Tab must still enter Works from the preceding chapter.
        button.classList.toggle('sr-only', !data.ready);
        if (!data.ready) continue;
        setters[i].x(box.left - rect.left); setters[i].y(box.top - rect.top);
        setters[i].width(Math.max(44, box.right - box.left)); setters[i].height(Math.max(44, box.bottom - box.top));
      }
      if (target && data.ready && (measuredWidth !== data.width || measuredHeight !== data.height)) {
        const panel = preview.getBoundingClientRect();
        if (open && data.width >= 1024) {
          position.x = 128;
          position.y = Math.max(88, Math.min(data.height - panel.height - 24, (data.height - panel.height) / 2));
        }
        else placeWorksPreview(data, target, panel.width, panel.height, position);
        previewX(position.x - rect.left); previewY(position.y - rect.top);
        measuredWidth = data.width; measuredHeight = data.height;
      }
    };
    const observer = new ResizeObserver(() => { measuredWidth = 0; draw(); });
    observer.observe(preview);
    data.onChange = draw; draw();
    return () => {
      if (data.onChange === draw) data.onChange = null;
      observer.disconnect();
    };
  }, { scope: root, dependencies: [layoutRef, fallback, target, open, i18n.resolvedLanguage], revertOnUpdate: true });
  // Opening: the title and its myth are born from starlight like every heading on the site,
  // while the mono lines are drawn in along the light.
  useGSAP((context, contextSafe) => {
    if (!open || reduced) return;
    root.current.querySelectorAll('[data-work-ink]').forEach((node, i) => {
      gsap.fromTo(node, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 0.9, delay: 0.3 + i * 0.16,
        ease: 'power2.inOut', clearProps: 'clipPath' });
    });
    root.current.querySelectorAll('[data-work-star]').forEach(node => revealStarlight(node, contextSafe, false));
    root.current.querySelectorAll('[data-work-dust]').forEach(node => revealDust(node, contextSafe, false));
  }, { scope: root, dependencies: [open, target, reduced, i18n.resolvedLanguage], revertOnUpdate: true });
  useGSAP(() => { ScrollTrigger.refresh(true); }, {
    scope: section, dependencies: [i18n.resolvedLanguage, reduced], revertOnUpdate: true,
  });

  const preview = <div id="work-preview" data-work-preview data-active={target ?? 'empty'} data-open={open || undefined}
        className={`absolute top-0 left-0 z-30 w-[calc(100%-2rem)] lg:w-72 xl:w-80 ${fallback ? 'static! mx-auto mt-8 w-full! max-w-md text-left' : ''}`}>
        {project && open ? <div data-work-content key={`${project.id}-open-${i18n.resolvedLanguage}`}
          onPointerEnter={cancelClose} onFocusCapture={event => focusProject(event, project.id)} onBlurCapture={leave}
          className="works-open-column rounded-sm border border-(--border-glass-subtle) bg-(--color-glass-surface) p-4 text-left backdrop-blur-md lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
          <p data-work-ink className="font-mono text-sm tracking-[0.18em] text-white/55 uppercase">{t(`works.constellations.${project.id}`)} · {t(`works.phenomena.${project.id}.name`)}</p>
          <h3 data-work-star className="mt-3 font-display text-xl leading-tight font-bold tracking-[-0.03em] lg:text-3xl">{t(`${path}.title`)}</h3>
          {project.award && <p data-work-ink className="mt-2 font-mono text-sm tracking-[0.16em] text-(--color-amber,#FFB25B) uppercase"><span aria-hidden="true" className="mr-2">✦</span>{t(`${path}.award`)}</p>}
          {project.event && <p data-work-ink className="mt-2 font-mono text-sm tracking-[0.16em] text-white/55 uppercase">{t(`${path}.event`)}</p>}
          {log && Array.isArray(story) ? <dl id="work-story" className="works-story mt-3 grid gap-2.5">
            {story.map(item => <div key={item.label}>
              <dt className="font-mono text-sm tracking-[0.12em] text-(--color-amber,#FFB25B) uppercase">{item.label}</dt>
              <dd className="mt-1 font-body text-sm leading-relaxed text-white/75">{item.text}</dd>
            </div>)}
          </dl> : <>
          <p data-work-dust className="mt-2 font-serif text-sm text-white/80 italic lg:text-base">{t(`works.myths.${project.id}`)}</p>
          <p data-work-dust className="mt-4 font-serif text-sm leading-relaxed text-(--color-amber,#FFB25B) italic">{t(`works.phenomena.${project.id}.line`)}</p>
          <p data-work-ink className="mt-4 font-mono text-sm tracking-[0.12em] text-white/55 uppercase">{t(`${path}.category`)}</p>
          <p data-work-dust className="mt-2 font-body text-sm leading-relaxed text-white/70">{t(`${path}.description`)}</p>
          <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1 font-mono text-sm text-white/50" aria-label={t('works.tagsLabel')}>
            {t(`${path}.tags`, { returnObjects: true }).map(tag => <li key={tag}>{tag}</li>)}
          </ul>
          </>}
          {Array.isArray(story) && <button type="button" data-work-story aria-expanded={log} aria-controls={log ? 'work-story' : undefined} onClick={() => { playRadioClick(); setLogFor(log ? null : target); }}
            className={`mt-3 inline-flex min-h-11 min-w-11 items-center font-mono text-sm text-white/80 underline decoration-white/25 underline-offset-4 hover:text-white ${focusRing}`}>
            <span aria-hidden="true" className="mr-2">{log ? '↑' : '✦'}</span>{t(log ? 'works.storyClose' : 'works.storyLabel')}</button>}
          <div className="mt-4 flex flex-wrap items-center gap-x-5">
            {project.id === 'edura' ? <>
              <a id="work-case-edura" href={EDURA_ROUTE} data-work-action onClick={event => { playRadioClick(); if (!nativeNavigation) navigateRoute(event, EDURA_ROUTE); }}
                className={`inline-flex min-h-11 min-w-11 items-center font-mono text-sm text-(--color-amber,#FFB45A) underline underline-offset-4 ${focusRing}`}>{t('works.viewCaseStudy')} <span aria-hidden="true" className="ml-2">→</span></a>
              <a href={project.link} data-work-behance onClick={playRadioClick} target="_blank" rel="noopener noreferrer"
                aria-label={`${t('works.behanceReference')} (${t('common.opensInNewTab')})`}
                className={`inline-flex min-h-11 min-w-11 items-center font-mono text-sm text-white/70 underline decoration-white/25 underline-offset-4 ${focusRing}`}>{t('works.behanceReference')} <span aria-hidden="true" className="ml-2">↗</span></a>
            </> : action(project, true)}
          </div>
          <button type="button" data-work-close onClick={dismiss}
            className={`mt-2 inline-flex min-h-11 min-w-11 items-center font-mono text-sm text-white/80 hover:text-white ${focusRing}`}>
            <span aria-hidden="true" className="mr-2">←</span>{t('works.backToOrbit')}</button>
        </div> : project ? <div data-work-content key={project.id}
          onPointerEnter={event => { cancelClose(); if (event.pointerType === 'mouse') interact('Hover', project.id); }} onPointerLeave={leave}
          onFocusCapture={event => focusProject(event, project.id)}
          onBlurCapture={leave}
          className={`grid min-h-48 grid-cols-[minmax(0,.6fr)_minmax(0,1fr)] items-center gap-3 rounded-sm border border-(--border-glass-subtle) bg-(--color-glass-surface) p-3 backdrop-blur-md lg:h-auto lg:grid-cols-1 lg:gap-2 ${fallback ? '' : 'lg:rounded-none lg:border-0 lg:border-l lg:border-white/20 lg:bg-black/60 lg:py-2 lg:pr-4 lg:pl-4 lg:text-left lg:backdrop-blur-sm'}`}>
          <img data-project-image src={project.imageUrl} alt={t(`${path}.previewAlt`)} width="1600" height={project.id === 'edura' ? 1131 : 900} loading="lazy" decoding="async"
            className={`aspect-[16/10] w-full object-contain ${fallback ? '' : 'lg:hidden'}`} />
          <div className="min-w-0">
            <p className="mb-2 font-mono text-sm tracking-[0.18em] text-white/60 uppercase">{t(`works.phenomena.${project.id}.name`)}</p>
            <h3 className="font-display text-sm leading-tight font-bold tracking-[-0.03em] lg:text-base">{t(`${path}.title`)}</h3>
            {project.award && <p className="mt-1 font-mono text-sm tracking-[0.14em] text-(--color-amber,#FFB25B) uppercase"><span aria-hidden="true" className="mr-1.5">✦</span>{t(`${path}.award`)}</p>}
            {project.event && <p className="mt-1 font-mono text-sm tracking-[0.14em] text-white/55 uppercase">{t(`${path}.event`)}</p>}
            <p className="mt-2 font-body text-sm leading-relaxed text-white/70">{t(`${path}.category`)}</p>
            {project.id === 'edura' ? <div className={`flex flex-wrap justify-center gap-x-4 ${fallback ? '' : 'lg:justify-start'}`}>
              <a id="work-case-edura" href={EDURA_ROUTE} data-work-action onClick={event => { playRadioClick(); if (!nativeNavigation) navigateRoute(event, EDURA_ROUTE); }}
                className={`inline-flex min-h-11 min-w-11 items-center font-mono text-sm text-white underline underline-offset-4 ${focusRing}`}>{t('works.viewCaseStudy')} <span aria-hidden="true" className="ml-2">↗</span></a>
              <a href={project.link} data-work-behance onClick={playRadioClick} target="_blank" rel="noopener noreferrer"
                aria-label={`${t('works.behanceReference')} (${t('common.opensInNewTab')})`}
                className={`inline-flex min-h-11 min-w-11 items-center font-mono text-sm text-white/70 underline decoration-white/25 underline-offset-4 ${focusRing}`}>{t('works.behanceReference')} <span aria-hidden="true" className="ml-2">↗</span></a>
            </div> : action(project, false)}
          </div>
        </div> : null}
      </div>;

  return <section ref={section} id="work" tabIndex={-1} aria-labelledby="works-heading" className={`relative ${fallback ? 'min-h-screen' : 'min-h-[160vh]'}`}>
    <div ref={root} data-work-background tabIndex={-1} role="group" aria-labelledby="works-heading"
      onKeyDownCapture={event => { pointer.current = 'keyboard'; if (event.key === 'Escape') { dismiss(); event.stopPropagation(); } }}
      onClick={event => { if (!event.target.closest('button,a,[data-work-content]')) dismiss(); }}
      className={`${fallback ? 'relative pb-20' : 'absolute inset-x-0 top-0 h-screen'} z-20 px-4 pt-20 text-(--text-primary) sm:px-8 ${fallback ? 'lg:pr-12 lg:pl-28' : 'lg:px-12'}`}>
      <header className={`mx-auto text-center ${fallback ? 'max-w-7xl' : 'max-w-5xl'}`}>
        <div className={`star-scrim transition-opacity duration-500 ${open ? 'pointer-events-none opacity-0' : ''}`}>
        <ConstellationCreditButton compact className="absolute top-20 left-4 sm:left-8 lg:left-12" />
        <p lang="en" className="mb-3 font-mono text-sm tracking-[0.2em] text-(--text-secondary)">{t('works.sectionLabel')}</p>
        <h2 id="works-heading" className="font-display text-[clamp(1rem,2.6vw,2.5rem)] leading-[1.3] font-bold tracking-[-0.04em]">{t('works.heading')}</h2>
        <p id="works-hint" className="pointer-events-none mx-auto mt-3 max-w-sm font-body text-sm leading-relaxed text-white/60">{t(fallback ? 'works.fallbackHint' : 'works.interactionHint')}</p>
        </div>
        {!fallback && <div role="group" aria-label={t('works.selectLabel')}>
          {projects.map(item => <div key={item.id}><button id={`work-target-${item.id}`} type="button" data-work-target={item.id}
            aria-label={`${t(`works.projects.${item.key}.title`)} · ${t(`works.constellations.${item.id}`)}`}
            aria-pressed={selection === item.id} aria-expanded={target === item.id} aria-controls="work-preview" aria-describedby="works-hint"
            onPointerEnter={event => { cancelClose(); if (event.pointerType === 'mouse') interact('Hover', item.id); }}
            onPointerLeave={leave}
            onPointerDown={event => { pointer.current = event.pointerType; }}
            onFocus={event => focusProject(event, item.id)}
            onBlur={leave}
            onClick={() => {
              cancelClose();
              const selected = useScrollStore.getState().worksSelection;
              if (['touch', 'pen'].includes(pointer.current)) clear();
              interact('Selection', selected === item.id && !fallback ? null : item.id);
              pointer.current = '';
            }}
            className={`min-h-11 min-w-11 cursor-pointer rounded-sm text-center ${focusRing} ${fallback ? 'border-b border-white/25 px-1 py-2' : 'absolute top-0 left-0'} ${target === item.id ? 'text-white' : 'text-white/65 hover:text-white'}`}>
            <span className={`${fallback ? 'block' : 'absolute -bottom-6 left-1/2 block w-max max-w-28 -translate-x-1/2 rounded-sm bg-(--bg-void)/70 px-1.5 lg:max-w-44 lg:bg-transparent lg:px-0'} transition-opacity duration-500 ${open && item.id !== project.id ? 'opacity-0' : ''}`}>
              <span className="block font-body text-sm lg:text-base font-medium">{t(`works.projects.${item.key}.title`)}</span>
              <span className="block font-mono text-sm text-white/55">{t(`works.constellations.${item.id}`)}</span>
            </span>
          </button>{project?.id === item.id && preview}</div>)}
        </div>}
        {/* Without the sky, all five projects sit side by side so they can be compared at a glance. */}
        {fallback && <ul className="mt-8 grid gap-4 text-left sm:grid-cols-2 lg:grid-cols-5">
          {projects.map(item => {
            const base = `works.projects.${item.key}`;
            return <li key={item.id} className="flex min-w-0 flex-col rounded-sm border border-(--border-glass-subtle) bg-(--color-glass-surface) p-3">
              <img src={item.imageUrl} alt={t(`${base}.previewAlt`)} width="1600" height={item.id === 'edura' ? 1131 : 900} loading="lazy" decoding="async"
                className="aspect-[16/10] w-full object-contain" />
              <p className="mt-3 font-mono text-sm tracking-[0.14em] text-white/60 uppercase">{t(`works.phenomena.${item.id}.name`)}</p>
              <h3 className="mt-1 font-display text-base leading-tight font-bold tracking-[-0.03em]">{t(`${base}.title`)}</h3>
              {item.award && <p className="mt-1 font-mono text-sm tracking-[0.14em] text-(--color-amber,#FFB25B) uppercase"><span aria-hidden="true" className="mr-1.5">✦</span>{t(`${base}.award`)}</p>}
              {item.event && <p className="mt-1 font-mono text-sm tracking-[0.14em] text-white/55 uppercase">{t(`${base}.event`)}</p>}
              <p className="mt-2 font-body text-sm leading-relaxed text-white/70">{t(`${base}.category`)}</p>
              <div className="mt-auto pt-2">{item.id === 'edura' ? <div className="flex flex-wrap gap-x-4">
                <a id="work-case-edura" href={EDURA_ROUTE} data-work-action onClick={event => { playRadioClick(); if (!nativeNavigation) navigateRoute(event, EDURA_ROUTE); }}
                  className={`inline-flex min-h-11 min-w-11 items-center font-mono text-sm text-white underline underline-offset-4 ${focusRing}`}>{t('works.viewCaseStudy')} <span aria-hidden="true" className="ml-2">↗</span></a>
                <a href={item.link} data-work-behance onClick={playRadioClick} target="_blank" rel="noopener noreferrer"
                  aria-label={`${t('works.behanceReference')} (${t('common.opensInNewTab')})`}
                  className={`inline-flex min-h-11 min-w-11 items-center font-mono text-sm text-white/70 underline decoration-white/25 underline-offset-4 ${focusRing}`}>{t('works.behanceReference')} <span aria-hidden="true" className="ml-2">↗</span></a>
              </div> : action(item, false)}</div>
            </li>;
          })}
        </ul>}
      </header>

      {(!project || fallback) && <div id="work-preview" data-work-preview data-active="empty" hidden />}
      <p aria-live="polite" aria-atomic="true" className="sr-only">{project ? `${t(`${path}.title`)}, ${project.award ? `${t(`${path}.award`)}, ` : ''}${project.event ? `${t(`${path}.event`)}, ` : ''}${t(`${path}.category`)}` : t('works.selectLabel')}</p>
    </div>
  </section>;
}
