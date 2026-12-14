import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useGSAP } from '@gsap/react';
import { gsap } from '@/hooks/useGSAPSetup';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useLangStore } from '@/stores/useLangStore';
import { PORTFOLIO_DATA } from '@/data';
import { revealVeil } from '@/stores/useVeilStore';

// One reader for every Works case study & PRD (EDURA, KINTRA, FinShield AI).
// Copy lives in i18n under cases.<id>; this file only knows images and outbound links.
const projects = PORTFOLIO_DATA.projects;
const CASES = {
  edura: {
    hero: 'overview',
    figures: { overview: [1400, 989], problem: [1400, 989], persona: [1400, 989], sitemap: [1400, 989], journey: [1400, 989], chatbot: [1400, 989], solution: [1400, 989] },
    links: [{ key: 'behance', href: projects[0].link, primary: true }],
  },
  kintra: {
    hero: 'screens',
    figures: { hub: [1400, 990], screens: [1400, 990] },
    links: [{ key: 'openPrototype', href: projects[4].link, primary: true }, { key: 'sourceCode', href: projects[4].repo }],
  },
  finshield: {
    hero: 'result',
    figures: { result: [1600, 900], community: [1400, 990], recovery: [1400, 990], api: [1400, 990] },
    links: [{ key: 'openLive', href: projects[2].link, primary: true }, { key: 'sourceCode', href: projects[2].repo }],
  },
};

const focusRing = 'focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-4';
const prose = 'max-w-[68ch] font-body text-base leading-[1.75] text-white/75 sm:text-lg';
const h2 = 'font-display text-[clamp(1.65rem,3vw,2.75rem)] leading-tight font-semibold tracking-tight text-balance';
const kicker = 'mb-4 font-mono text-sm tracking-[0.18em] text-(--color-amber,#FFB25B) uppercase';
const rule = 'border-t border-white/15';
const list = 'space-y-3 font-body text-base leading-relaxed text-white/75 sm:text-lg';
const bullet = 'relative pl-6 before:absolute before:top-[0.8em] before:left-0 before:h-px before:w-3 before:bg-(--color-amber,#FFB25B)';
const arr = value => (Array.isArray(value) ? value : []);

function Figure({ base, project, id, t, priority = false }) {
  const [width, height] = CASES[project].figures[id];
  const src = `/projects/${project}/${id}.webp`;
  return <figure className="my-10 sm:my-14">
    <img src={src} width={width} height={height} alt={t(`${base}.figures.${id}.alt`)}
      loading={priority ? 'eager' : 'lazy'} decoding="async" className="h-auto w-full rounded-sm object-contain" />
    <figcaption className="mt-4 flex flex-col gap-2 font-body text-sm leading-relaxed text-(--text-secondary) sm:flex-row sm:items-start sm:justify-between sm:gap-8">
      <p className="max-w-[75ch]">{t(`${base}.figures.${id}.caption`)}</p>
      <a href={src} target="_blank" rel="noopener noreferrer"
        aria-label={`${t('caseStudy.viewOriginal')}: ${t(`${base}.figures.${id}.name`)} (${t('common.opensInNewTab')})`}
        className={`inline-flex min-h-11 shrink-0 items-center gap-2 self-start underline decoration-white/25 underline-offset-4 ${focusRing}`}>
        {t('caseStudy.viewOriginal')} <span aria-hidden="true">↗</span>
      </a>
    </figcaption>
  </figure>;
}

function Table({ data, caption }) {
  if (!data?.head) return null;
  return <div className="mt-8 overflow-x-auto">
    <table className="w-full min-w-[34rem] border-collapse text-left font-body text-sm sm:text-base">
      <caption className="sr-only">{caption}</caption>
      <thead><tr className="border-b border-white/25">
        {data.head.map(cell => <th key={cell} scope="col" className="py-3 pr-6 font-mono text-sm font-normal tracking-wider text-(--text-secondary) uppercase">{cell}</th>)}
      </tr></thead>
      <tbody>{data.rows.map(row => <tr key={row.join('|')} className="border-b border-white/10 align-top">
        {row.map((cell, index) => index === 0
          ? <th key={index} scope="row" className="py-4 pr-6 font-medium text-white/90">{cell}</th>
          : <td key={index} className={`py-4 pr-6 leading-relaxed ${['Bỏ', 'Drop'].includes(cell) ? 'text-white/50' : ['Giữ', 'Keep'].includes(cell) ? 'text-(--color-amber,#FFB25B)' : 'text-white/75'}`}>{cell}</td>)}
      </tr>)}</tbody>
    </table>
  </div>;
}

function Bullets({ items }) {
  if (!items.length) return null;
  return <ul className={`mt-6 ${list}`}>{items.map(item => <li key={item} className={bullet}>{item}</li>)}</ul>;
}

export default function CaseStudy({ id, onReturn }) {
  const root = useRef(null);
  const { t, i18n } = useTranslation();
  const reduced = useReducedMotion();
  const lang = useLangStore(state => state.lang);
  const setLang = useLangStore(state => state.setLang);
  const base = `cases.${id}`;
  const get = key => t(`${base}.${key}`, { returnObjects: true, defaultValue: null });
  const facts = arr(get('facts'));
  const roles = arr(get('role.items'));
  const chapters = arr(get('chapters'));
  const prd = get('prd') ?? {};
  const next = arr(get('next.items'));
  const notes = arr(get('notes.items'));
  const { hero } = CASES[id];
  const contents = [...chapters.map(chapter => ({ id: `case-${chapter.id}`, label: chapter.kicker })), { id: 'case-prd', label: t('caseStudy.prdKicker') }];

  // Open the route veil once the hero image is decoded and the page has painted.
  useEffect(() => {
    let frame = 0, live = true;
    const image = root.current?.querySelector('img');
    Promise.race([image?.decode?.().catch(() => {}), new Promise(done => setTimeout(done, 1500))])
      .then(() => { if (live) frame = requestAnimationFrame(() => { frame = requestAnimationFrame(revealVeil); }); });
    return () => { live = false; cancelAnimationFrame(frame); };
  }, [id]);

  useGSAP(() => {
    if (reduced) return;
    gsap.fromTo('[data-reader-intro]', { y: 12, opacity: 0.65 }, {
      y: 0, opacity: 1, duration: 0.6, stagger: 0.06, ease: 'power2.out',
    });
  }, { scope: root, dependencies: [reduced, id], revertOnUpdate: true });

  const jump = (event, target) => {
    const element = document.getElementById(target);
    if (!element) return;
    event.preventDefault();
    element.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    element.focus({ preventScroll: true });
  };
  const outbound = (link, className) => <a key={link.key} href={link.href} target="_blank" rel="noopener noreferrer"
    aria-label={`${t(`caseStudy.${link.key}`)} (${t('common.opensInNewTab')})`}
    className={`inline-flex min-h-11 items-center gap-2 font-mono text-sm underline underline-offset-4 ${link.primary ? 'text-(--color-amber,#FFB25B)' : 'text-white/70 decoration-white/25'} ${focusRing} ${className ?? ''}`}>
    {t(`caseStudy.${link.key}`)} <span aria-hidden="true">↗</span></a>;
  const back = <button type="button" data-case-return onClick={onReturn} disabled={!onReturn}
    className={`inline-flex min-h-11 items-center gap-2 font-body text-sm disabled:cursor-default disabled:text-(--text-secondary) ${focusRing}`}>
    <span aria-hidden="true">←</span> {t('caseStudy.return')}</button>;

  return <div ref={root} data-case-reader={id} className="min-h-dvh bg-(--bg-void) px-4 pt-[calc(4.5rem+env(safe-area-inset-top))] text-(--text-primary) sm:px-8 lg:px-12">
    <header className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 border-b border-white/15 py-4 pt-[max(1rem,env(safe-area-inset-top))]">
      <div role="group" aria-label={t('nav.languageLabel')} className="ml-auto flex gap-1 sm:order-3 sm:ml-0">
        {['vi', 'en'].map(language => <button key={language} type="button" onClick={() => setLang(language)} aria-pressed={lang === language}
          aria-label={t(language === 'vi' ? 'nav.langViFull' : 'nav.langEnFull')}
          className={`min-h-11 min-w-11 cursor-pointer font-mono text-sm uppercase underline-offset-4 ${focusRing} ${lang === language ? 'text-white underline' : 'text-(--text-secondary)'}`}>{language.toUpperCase()}</button>)}
      </div>
      <div className="w-full sm:order-2 sm:ml-auto sm:w-auto">{back}</div>
    </header>

    <main id="case-main" tabIndex={-1} className="mx-auto max-w-7xl pb-16 pt-12 sm:pt-20 lg:pt-24">
      <article aria-labelledby="case-title">
        <header className="mb-10 sm:mb-16">
          <p className="mb-6 font-mono text-sm uppercase tracking-widest text-(--text-secondary)">{t(`${base}.eyebrow`)}</p>
          <h1 id="case-title" data-reader-intro className="outline-none font-display text-[clamp(3rem,8.8vw,8.5rem)] leading-[1.05] font-bold tracking-[-0.055em] text-balance">{t(`${base}.title`)}</h1>
          <p data-reader-intro className="mt-6 font-serif text-[clamp(1.5rem,3.4vw,2.75rem)] leading-tight font-light text-(--color-amber,#FFB25B) italic">{t(`${base}.lead`)}</p>
          <p data-reader-intro className="mt-8 max-w-[58ch] font-body text-lg leading-relaxed text-white/90 sm:mt-10 sm:text-2xl">{t(`${base}.intro`)}</p>
          <p className="mt-6 max-w-[68ch] font-body text-sm leading-relaxed text-(--text-secondary)">{t(`${base}.context`)}</p>
          <div className="mt-6 flex flex-wrap gap-x-6">{CASES[id].links.map(link => outbound(link))}</div>
          {facts.length > 0 && <dl className={`mt-10 grid gap-x-8 gap-y-6 pt-6 sm:grid-cols-2 lg:grid-cols-4 ${rule}`}>
            {facts.map(fact => <div key={fact.label}>
              <dt className="font-mono text-sm tracking-wider text-(--text-secondary) uppercase">{fact.label}</dt>
              <dd className="mt-2 font-body text-base leading-snug text-white/90">{fact.value}</dd>
            </div>)}
          </dl>}
          <nav aria-label={t('caseStudy.contents')} className="mt-10">
            <p className="font-mono text-sm tracking-wider text-(--text-secondary) uppercase">{t('caseStudy.contents')}</p>
            <ol className="mt-2 flex flex-wrap gap-x-6">
              {contents.map((entry, index) => <li key={entry.id}>
                <a href={`#${entry.id}`} onClick={event => jump(event, entry.id)}
                  className={`inline-flex min-h-11 items-center gap-2 font-body text-sm text-white/75 underline decoration-white/20 underline-offset-4 hover:text-white ${focusRing}`}>
                  <span aria-hidden="true" className="font-mono text-white/40">{String(index + 1).padStart(2, '0')}</span>{entry.label}</a>
              </li>)}
            </ol>
          </nav>
        </header>

        <Figure base={base} project={id} id={hero} t={t} priority />

        {roles.length > 0 && <section aria-labelledby="case-role" className={`mt-16 grid gap-8 pt-12 sm:mt-24 sm:pt-16 lg:grid-cols-12 lg:gap-12 ${rule}`}>
          <h2 id="case-role" className={`${h2} lg:col-span-5`}>{t(`${base}.role.heading`)}</h2>
          <div className="space-y-12 lg:col-span-7">
            {roles.map(role => <div key={role.title}>
              <h3 className="font-body text-xl font-medium sm:text-2xl">{role.title}</h3>
              <p className={`mt-3 ${prose}`}>{role.body}</p>
              <Bullets items={arr(role.points)} />
            </div>)}
          </div>
        </section>}

        {chapters.map((chapter, index) => <section key={chapter.id} id={`case-${chapter.id}`} tabIndex={-1} aria-labelledby={`case-${chapter.id}-title`}
          className={`mt-16 scroll-mt-24 pt-12 outline-none sm:mt-24 sm:pt-16 ${rule}`}>
          <div className="grid gap-6 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-5">
              <p className={kicker}><span aria-hidden="true" className="mr-3 text-white/40">{String(index + 1).padStart(2, '0')}</span>{chapter.kicker}</p>
              <h2 id={`case-${chapter.id}-title`} className={h2}>{chapter.heading}</h2>
            </div>
            <div className="lg:col-span-7">
              {arr(chapter.body).map(paragraph => <p key={paragraph} className={`${prose} mt-6 first:mt-0`}>{paragraph}</p>)}
              <Bullets items={arr(chapter.points)} />
            </div>
          </div>
          {arr(chapter.steps).length > 0 && <ol className="mt-10 grid gap-px overflow-hidden rounded-sm border border-white/15 bg-white/15 sm:grid-cols-2 lg:grid-cols-5">
            {chapter.steps.map((step, stepIndex) => <li key={step.title} className="bg-(--bg-void) p-5">
              <p className="font-mono text-sm text-(--color-amber,#FFB25B)">{String(stepIndex + 1).padStart(2, '0')} · {step.title}</p>
              <p className="mt-1 font-mono text-sm text-white/50">{step.channel}</p>
              <p className="mt-4 font-body text-base leading-relaxed text-white/80">{step.body}</p>
            </li>)}
          </ol>}
          <Table data={chapter.table} caption={chapter.heading} />
          {arr(chapter.figures).filter(figure => figure !== hero).map(figure => <Figure key={figure} base={base} project={id} id={figure} t={t} />)}
        </section>)}

        <section id="case-prd" tabIndex={-1} aria-labelledby="case-prd-title" className="mt-20 scroll-mt-24 border-t-2 border-(--color-amber,#FFB25B)/60 pt-12 outline-none sm:mt-32 sm:pt-16">
          <div className="grid gap-6 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-5">
              <p className={kicker}>{t('caseStudy.prdKicker')}</p>
              <h2 id="case-prd-title" className={h2}>{t('caseStudy.prdHeading')}</h2>
            </div>
            <p className={`${prose} lg:col-span-7`}>{prd.intro}</p>
          </div>

          <div className="mt-12 grid gap-10 md:grid-cols-2">
            {[['goals', prd.goals], ['nonGoals', prd.nonGoals]].map(([key, items]) => <div key={key} className={`pt-6 ${rule}`}>
              <h3 className="font-body text-xl font-medium sm:text-2xl">{t(`caseStudy.${key}`)}</h3>
              <Bullets items={arr(items)} />
            </div>)}
          </div>

          {arr(prd.stories).length > 0 && <div className={`mt-14 pt-6 ${rule}`}>
            <h3 className="font-body text-xl font-medium sm:text-2xl">{t('caseStudy.stories')}</h3>
            <ol className="mt-8 grid gap-x-12 gap-y-10 lg:grid-cols-2">
              {prd.stories.map(story => <li key={story.id}>
                <p className="font-mono text-sm text-(--color-amber,#FFB25B)">{story.id}</p>
                <h4 className="mt-1 font-body text-lg font-medium sm:text-xl">{story.title}</h4>
                <p className="mt-3 font-serif text-base leading-relaxed text-white/85 italic sm:text-lg">{story.story}</p>
                <ul className="mt-4 space-y-2 font-body text-base leading-relaxed text-white/70">
                  {arr(story.criteria).map(item => <li key={item} className="flex gap-3"><span aria-hidden="true" className="text-white/40">✓</span><span>{item}</span></li>)}
                </ul>
              </li>)}
            </ol>
          </div>}

          {prd.metrics && <div className={`mt-14 pt-6 ${rule}`}>
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
              <h3 className="font-body text-xl font-medium sm:text-2xl">{t('caseStudy.metrics')}</h3>
              <p className="font-mono text-sm text-white/55">{prd.metrics.note}</p>
            </div>
            <dl className="mt-8 grid gap-x-12 gap-y-8 md:grid-cols-2">
              {arr(prd.metrics.items).map(item => <div key={item.label}>
                <dt className="font-mono text-sm tracking-wider text-(--color-amber,#FFB25B) uppercase">{item.label}</dt>
                <dd className="mt-2 font-body text-base leading-relaxed text-white/75 sm:text-lg">{item.body}</dd>
              </div>)}
            </dl>
          </div>}

          {arr(prd.phases).length > 0 && <div className={`mt-14 pt-6 ${rule}`}>
            <h3 className="font-body text-xl font-medium sm:text-2xl">{t('caseStudy.phases')}</h3>
            <ol className="mt-8 grid gap-8 md:grid-cols-3">
              {prd.phases.map(phase => <li key={phase.label} className="border-l border-white/20 pl-5">
                <p className="font-mono text-sm tracking-wider text-white/55 uppercase">{phase.label}</p>
                <h4 className="mt-2 font-body text-lg font-medium">{phase.title}</h4>
                <p className="mt-3 font-body text-base leading-relaxed text-white/75">{phase.body}</p>
                {phase.gate && <p className="mt-3 font-body text-sm leading-relaxed text-(--color-amber,#FFB25B)">{phase.gate}</p>}
              </li>)}
            </ol>
          </div>}

          {prd.risks && <div className={`mt-14 pt-6 ${rule}`}>
            <h3 className="font-body text-xl font-medium sm:text-2xl">{t('caseStudy.risks')}</h3>
            <Table data={prd.risks} caption={t('caseStudy.risks')} />
          </div>}
        </section>

        {(next.length > 0 || notes.length > 0) && <section aria-label={t(`${base}.next.heading`)} className={`mt-16 grid gap-10 pt-12 sm:mt-24 sm:pt-16 md:grid-cols-2 ${rule}`}>
          {next.length > 0 && <div>
            <h2 className={h2}>{t(`${base}.next.heading`)}</h2>
            <Bullets items={next} />
          </div>}
          {notes.length > 0 && <div>
            <h2 className="font-body text-xl font-medium sm:text-2xl">{t(`${base}.notes.heading`)}</h2>
            <ul className="mt-6 space-y-3 font-body text-sm leading-relaxed text-(--text-secondary)">{notes.map(note => <li key={note}>{note}</li>)}</ul>
          </div>}
        </section>}
      </article>
    </main>

    <footer className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 border-t border-white/15 py-8 pb-[max(2rem,env(safe-area-inset-bottom))] font-body text-sm">
      {back}
      <nav aria-label={t('caseStudy.links')} className="flex flex-wrap gap-x-6">{CASES[id].links.map(link => outbound(link))}</nav>
    </footer>
    <p aria-live="polite" className="sr-only">{i18n.resolvedLanguage === 'vi' ? t('nav.langViFull') : t('nav.langEnFull')}</p>
  </div>;
}
