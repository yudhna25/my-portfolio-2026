import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ACHIEVEMENTS, ACHIEVEMENT_GROUPS } from '@/data/achievements';
import { CASE_ROUTES } from '@/stores/useRouteStore';
import { veilTo } from '@/stores/useVeilStore';
import { Lightbox } from '@/components/ui/Lightbox';
import { MixedText } from '@/components/ui/MixedText';
import '@/styles/achievements.css';

const linkClass = 'inline-flex min-h-11 min-w-11 items-center font-mono text-sm text-(--accent-amber) underline decoration-current/40 underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-4';

// Where each star of a group sits across the thread (0..100). The thread is one figure per
// group: every row draws the stroke from its own star to the next one.
const THREAD = { awards: [22, 74, 38, 84], certifications: [66, 28, 78, 40], credentials: [50] };

function ThreadStar({ group, index }) {
  const xs = THREAD[group];
  const next = xs[index + 1];
  return <span aria-hidden="true" className="ach-thread" data-star={`${group}-${index}`}>
    {next !== undefined && <svg className="ach-line" viewBox="0 0 100 100" preserveAspectRatio="none"><line x1={xs[index]} y1="0" x2={next} y2="100" /></svg>}
    <svg className="ach-star" viewBox="0 0 100 24" preserveAspectRatio="xMidYMid meet">
      <g transform={`translate(${xs[index]} 12)`}>
        <path className="ach-spikes" d="M0-11 .7-.7 11 0 .7.7 0 11-.7.7-11 0-.7-.7Z" />
        <circle r={group === 'certifications' ? 2 : 2.8} />
      </g>
    </svg>
  </span>;
}

export default function Achievements() {
  const { t, i18n } = useTranslation();
  // The last certificate stays in the lightbox while it fades out.
  const [shown, setShown] = useState({ item: null, open: false });
  const close = useCallback(() => setShown(state => ({ ...state, open: false })), []);
  const newTab = t('common.opensInNewTab');
  const text = (id, key) => t(`achievements.items.${id}.${key}`);
  const verifyLink = item => {
    const label = t('achievements.actions.verify', { provider: item.verify.provider });
    return <a href={item.verify.url} target="_blank" rel="noopener noreferrer" aria-label={`${label}: ${text(item.id, 'title')} (${newTab})`} className={linkClass}>{label}<span aria-hidden="true" className="ml-2">↗</span></a>;
  };

  return <section id="achievements" lang={i18n.resolvedLanguage} data-theme="dark" aria-labelledby="achievements-heading"
    className="ach relative px-6 pt-24 pb-[30vh] text-(--text-primary) sm:px-8 lg:pt-28 lg:pr-12 lg:pl-28">
    <div className="mx-auto max-w-7xl">
      <header className="star-scrim max-w-4xl">
        <p key={`label-${i18n.resolvedLanguage}`} lang="en" data-reveal="signal" className="mb-5 font-mono text-sm tracking-[0.2em] text-(--text-secondary)">{t('achievements.sectionLabel')}</p>
        <h2 key={i18n.resolvedLanguage} id="achievements-heading" aria-label={t('achievements.heading')} data-reveal="starlight" className="font-display text-[clamp(1.75rem,4.5vw,4rem)] font-bold uppercase leading-[1.2] tracking-[-0.035em]"><MixedText text={t('achievements.heading')} accent={t('achievements.headingAccent')} /></h2>
        <p key={`intro-${i18n.resolvedLanguage}`} data-reveal="dust" className="mt-5 max-w-[16rem] sm:max-w-md font-body text-base leading-relaxed text-white/85">{t('achievements.intro')}</p>
      </header>
      {ACHIEVEMENT_GROUPS.map(group => {
        const items = ACHIEVEMENTS.filter(item => item.type === group);
        const quiet = group === 'certifications';
        return <section key={group} aria-labelledby={`achievements-${group}`} className="mt-20 lg:mt-28">
          <h3 id={`achievements-${group}`} data-reveal="items" className="mix-em text-2xl text-white/90 lg:text-3xl">{t(`achievements.groups.${group}`)}</h3>
          <ul className="mt-8 list-none p-0">
            {items.map((item, index) => {
              const title = text(item.id, 'title');
              const actions = item.project || item.image || item.verify;
              return <li key={item.id} data-achievement={item.id} className="ach-row">
                <ThreadStar group={group} index={index} />
                <div className={`ach-body star-scrim ${quiet ? 'pb-10' : 'pb-14 lg:pb-16'}`}>
                  <h4 data-reveal="items" className={`ach-name font-display font-semibold leading-[1.2] tracking-[-0.03em] text-balance ${quiet ? 'text-[clamp(1.15rem,1.7vw,1.6rem)]' : 'text-[clamp(1.5rem,3.1vw,2.9rem)]'}`}>{title}</h4>
                  <p data-reveal="items" className="ach-meta font-body text-base text-white/85">
                    <span className="block">{text(item.id, 'issuer')}</span>
                    <span className="block tabular-nums text-white/70">{text(item.id, 'period')}</span>
                  </p>
                  <div className="ach-about min-w-0">
                    {i18n.exists(`achievements.items.${item.id}.description`) && <p key={`about-${i18n.resolvedLanguage}`} data-reveal="dust" className="max-w-[54ch] font-body text-base leading-relaxed text-white/85 lg:text-lg">{text(item.id, 'description')}</p>}
                    {actions && <p className="mt-2 flex flex-wrap gap-x-7">
                      {item.image && <button type="button" aria-haspopup="dialog" aria-label={`${t('achievements.actions.view')}: ${title}`} onClick={() => setShown({ item, open: true })} className={linkClass}>{t('achievements.actions.view')}</button>}
                      {item.verify && verifyLink(item)}
                      {item.project && <a href={CASE_ROUTES[item.project]} aria-label={`${t('achievements.actions.project')}: ${title}`} onClick={event => veilTo(event, CASE_ROUTES[item.project], title, t('achievements.actions.project'))} className={linkClass}>{t('achievements.actions.project')}<span aria-hidden="true" className="ml-2">→</span></a>}
                    </p>}
                  </div>
                </div>
              </li>;
            })}
          </ul>
        </section>;
      })}
    </div>
    <Lightbox open={shown.open} onClose={close} image={shown.item?.image}
      alt={shown.item ? t('achievements.lightbox.alt', { title: text(shown.item.id, 'title') }) : ''}
      caption={shown.item ? text(shown.item.id, 'caption') : undefined} closeLabel={t('achievements.lightbox.close')}>
      {shown.item?.verify && verifyLink(shown.item)}
    </Lightbox>
  </section>;
}
