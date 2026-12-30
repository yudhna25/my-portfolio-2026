import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { PortalHeading } from '@/components/effects/PortalHeading';
import { ModeStatus, ModeSwitcher } from '@/components/ui/ModeSwitcher';
import { modeIntro, modeName } from '@/lib/modeText';
import { useModeTransition } from '@/hooks/useModeTransition';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useModeStore } from '@/stores/useModeStore';

export default function Hero({ active, opening }) {
  const { t } = useTranslation();
  const host = useRef(null);
  const mode = useModeStore(state => state.mode);
  const reduced = useReducedMotion();
  useModeTransition({ scope: host, reduced });
  return <div ref={host} className="contents">
    <PortalHeading label={t('hero.portfolio')} heading={t('hero.heading')} year={t('hero.year')} name={t('hero.name')} role={modeName(t, mode)} visible={active} opening={opening}>
      <p data-hero-layer="intro" data-mode-swap className="hero-intro mt-6 w-full text-balance font-body text-sm leading-relaxed text-secondary md:mt-8 md:text-base">{modeIntro(t, mode)}</p>
      <ModeSwitcher />
      <ModeStatus />
      <p data-hero-layer="indicator" className="fixed bottom-[max(2rem,env(safe-area-inset-bottom))] left-4 right-4 font-mono text-sm tracking-[0.12em] md:left-[14vw]">{t('hero.scrollIndicator')}</p>
    </PortalHeading>
  </div>;
}
