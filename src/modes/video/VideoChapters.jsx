import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { MixedText } from '@/components/ui/MixedText';
import Footer from '@/components/Footer';
import { ACHIEVEMENTS } from '@/data/achievements';
import { educationInstitutions } from '@/data/education';
import '@/styles/video.css';

const MODE = 'video';
const JOBS = ['hosanaMedia', 'upwork'];
const TOOLS = ['premiere-pro', 'davinci-resolve', 'after-effects', 'photoshop', 'illustrator', 'ai'];
const SOCIALS = ['facebook', 'linkedin', 'behance'];
const link = 'inline-flex min-h-11 items-center underline decoration-white/40 underline-offset-4 hover:decoration-(--accent-amber) focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white';

function Chapter({ id, story = id, label, heading, accent, children }) {
  return <section id={id} data-story-chapter={story} aria-labelledby={`${id}-heading`} className="video-chapter">
    <div className="video-column">
      <p lang="en" className="font-mono text-sm tracking-[0.16em] text-(--text-secondary)">{label}</p>
      <h2 id={`${id}-heading`} data-reveal="starlight" aria-label={heading} className="mt-4 font-display text-[clamp(1.75rem,3.6vw,3.5rem)] leading-[1.12] font-bold tracking-[-0.035em] text-balance">
        <MixedText text={heading} accent={accent} />
      </h2>
      <div className="mt-8">{children}</div>
    </div>
  </section>;
}

function Milestones({ items }) {
  return <ul className="flex flex-col gap-6">
    {items.map(({ id, title, meta, body }) => <li key={id}>
      <p className="text-lg leading-snug font-medium">{title}</p>
      <p className="mt-1 text-sm text-(--text-secondary)">{meta}</p>
      {body && <p className="mt-2 text-base leading-relaxed">{body}</p>}
    </li>)}
  </ul>;
}

export function VideoChapters({ onReady }) {
  const { t } = useTranslation();
  const { t: v } = useTranslation('video');
  useEffect(() => { onReady(true); return () => onReady(false); }, [onReady]);

  const school = id => key => t(`education.institutions.${id}.${key}`);
  const award = id => key => t(`achievements.items.${id}.${key}`, { defaultValue: '' });
  const job = id => key => t(`experience.positions.${id}.${key}`);

  return <div data-video-chapters>
    <Chapter id="about" label={t('about.sectionLabel')} heading={t('about.heading').replace(' / ', ' ')}>
      <p data-reveal="dust" className="text-xl leading-relaxed text-pretty">{v('about.lead')}</p>
      <p className="mt-6 text-base leading-relaxed text-pretty">{v('about.body')}</p>
    </Chapter>
    <Chapter id="education" label={t('education.sectionLabel')} heading={t('nav.education')}>
      <Milestones items={['greenAcademy', 'arenaMultimedia', 'saigonUniversity'].filter(id => educationInstitutions.some(item => item.id === id)).map(id => {
        const text = school(id);
        return { id, title: text('name'), meta: `${text('period')} · ${text('degree')}`, body: id === 'saigonUniversity' ? null : text('description') };
      })} />
    </Chapter>
    <Chapter id="achievements" label={t('achievements.sectionLabel')} heading={t('nav.achievements')}>
      <Milestones items={ACHIEVEMENTS.filter(item => item.modes.includes(MODE)).map(({ id }) => {
        const text = award(id);
        return { id, title: text('title'), meta: `${text('issuer')} · ${text('period')}`, body: text('description') };
      })} />
    </Chapter>
    <Chapter id="experience" label={t('experience.sectionLabel')} heading={t('experience.heading')} accent={t('experience.headingAccent')}>
      <Milestones items={JOBS.map(id => {
        const text = job(id);
        return { id, title: text('company'), meta: `${text('role')} · ${text('period')}`, body: text('description') };
      })} />
    </Chapter>
    <Chapter id="work" story="works" label="The Water Mirror" heading={v('works.heading')}>
      <p className="text-lg leading-relaxed text-pretty">{v('works.lead')}</p>
      <div className="mt-8"><Milestones items={[{ id: 'luongDien', title: 'Lưỡng Diện', meta: v('works.luongDien'), body: award('luongDien')('description') }]} /></div>
    </Chapter>
    <Chapter id="skills" label={t('skills.sectionLabel')} heading={v('skills.heading')} accent={v('skills.accent')}>
      <p className="text-lg leading-relaxed text-pretty">{v('skills.lead')}</p>
      <ul className="mt-8 grid grid-cols-2 gap-x-8 gap-y-4 text-lg">
        {TOOLS.map(id => <li key={id}>{t(`skills.toolNames.${id}`)}</li>)}
      </ul>
    </Chapter>
    <Chapter id="transmission" story="contact" label={t('contact.sectionLabel')} heading={t('contact.heading')}>
      <p className="text-lg leading-relaxed text-pretty">{t('contact.subHeading')}</p>
      <a href={t('contact.emailUrl')} className={`${link} mt-6 font-serif text-[clamp(1.25rem,2.4vw,2.25rem)] font-light italic`}>{t('contact.email')}</a>
      <div className="mt-6 flex flex-wrap gap-x-8 gap-y-2 text-base">
        {SOCIALS.map(id => <a key={id} href={t(`contact.${id}Url`)} target="_blank" rel="noopener noreferrer" aria-label={`${t(`contact.${id}Label`)} (${t('common.opensInNewTab')})`} className={link}>{t(`contact.${id}Label`)}</a>)}
        <a href={`tel:${t('contact.phone').replace(/\s/g, '')}`} className={`${link} tabular-nums`}>{t('contact.phone')}</a>
      </div>
    </Chapter>
    <Footer />
  </div>;
}
