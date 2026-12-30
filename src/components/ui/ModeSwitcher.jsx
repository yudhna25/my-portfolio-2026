import { useTranslation } from 'react-i18next';
import { AVAILABLE_MODES, loadMode, useModeStore } from '@/stores/useModeStore';
import { modeName } from '@/lib/modeText';
import '@/styles/mode.css';

const STEP = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };

// Each mode is a star on one orbit around the black hole. Hidden while there is only one.
export function ModeSwitcher({ variant = 'hero', onChoose }) {
  const { t } = useTranslation();
  const mode = useModeStore(state => state.mode);
  const target = useModeStore(state => state.target);
  if (AVAILABLE_MODES.length < 2) return null;

  const choose = (id) => (onChoose ?? useModeStore.getState().request)(id);
  // Fetch the mode as soon as someone reaches for it; a failure is reported on choosing.
  const prepare = (id) => { loadMode(id).catch(() => {}); };
  const onKeyDown = (event) => {
    const at = AVAILABLE_MODES.indexOf(target), last = AVAILABLE_MODES.length - 1;
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? last
      : STEP[event.key] ? (at + STEP[event.key] + last + 1) % (last + 1) : null;
    if (next === null) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.querySelectorAll('[role="radio"]')[next].focus();
    if (variant === 'hero') choose(AVAILABLE_MODES[next]);
  };

  return <div role="radiogroup" aria-label={t('modes.label')} data-mode-switcher={variant} data-count={AVAILABLE_MODES.length} onKeyDown={onKeyDown} className="mode-switcher">
    {AVAILABLE_MODES.map(id => <button key={id} type="button" role="radio" aria-checked={mode === id} tabIndex={target === id ? 0 : -1}
      data-chosen={target === id} onClick={() => choose(id)} onPointerEnter={() => prepare(id)} onFocus={() => prepare(id)}
      className="mode-option focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
      <span aria-hidden="true" className="mode-star" />
      <span data-mode-name>{modeName(t, id)}</span>
    </button>)}
  </div>;
}

/** Says out loud what a switch did, once. */
export function ModeStatus() {
  const { t } = useTranslation();
  const mode = useModeStore(state => state.mode);
  const phase = useModeStore(state => state.phase);
  const failed = useModeStore(state => state.failed);
  const name = modeName(t, mode);
  return <p role="status" className={failed ? 'mode-failed' : 'sr-only'}>
    {failed ? t('modes.failed', { name }) : phase === 'in' ? t('modes.now', { name }) : ''}
  </p>;
}
