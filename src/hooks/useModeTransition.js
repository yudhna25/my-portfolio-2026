import { useCallback, useEffect } from 'react';
import { gsap, SplitText, useGSAPSetup } from '@/hooks/useGSAPSetup';
import { useModeStore } from '@/stores/useModeStore';
import { useScrollStore } from '@/stores/useScrollStore';
import { modePulse } from '@/3d/utils/portal';

const OUT = 0.44;   // the old words fall in
const IN = 0.61;    // the new ones pour out: 1.05 s in all
const STAGGER = 0.45;
const SWIRL = 1.9;  // radians a letter turns on its way
const IVORY = [237, 235, 227], AMBER = [255, 178, 91];

// Letters ride one gravity well: each turns around the hole as its orbit shrinks, stretched
// towards the centre and heated to the colour of the disk. `fall` 0 = at rest, 1 = swallowed.
function createWell(chars, hole) {
  const letters = chars.map((node) => {
    const box = node.getBoundingClientRect();
    const x = box.left + box.width / 2 - hole.x, y = box.top + box.height / 2 - hole.y;
    return { node, x, y, r: Math.hypot(x, y), angle: Math.atan2(y, x) };
  });
  const far = Math.max(1, ...letters.map(letter => letter.r));
  return (time, turn) => letters.forEach(({ node, x, y, r, angle }) => {
    // Nearest falls first; on the way out the farthest leaves first, so the line never bunches up.
    const well = turn > 0 ? time : 1 - time;
    const t = gsap.utils.clamp(0, 1, well * (1 + STAGGER) - r / far * STAGGER);
    const fall = t * t * t;
    const at = angle + turn * SWIRL * fall * fall, radius = r * (1 - fall);
    const stretch = Math.sin(Math.PI * Math.min(1, fall * 1.15)) * 1.6;
    const scale = Math.max(0.02, (1 - fall) ** 0.55);
    const lean = at * Math.min(1, stretch);
    node.style.transform = `translate(${(Math.cos(at) * radius - x).toFixed(2)}px, ${(Math.sin(at) * radius - y).toFixed(2)}px) `
      + `rotate(${lean.toFixed(3)}rad) scale(${(scale * (1 + stretch)).toFixed(3)}, ${scale.toFixed(3)}) rotate(${(-lean).toFixed(3)}rad)`;
    node.style.opacity = fall > 0.985 ? 0 : 1;
    const heat = Math.min(1, fall * 1.8);
    node.style.color = heat > 0.01 ? `rgb(${IVORY.map((c, i) => Math.round(c + (AMBER[i] - c) * heat)).join(' ')})` : '';
  });
}

/** Plays the switch on the Hero's `[data-mode-swap]` lines whenever the mode store asks for it. */
export function useModeTransition({ scope, reduced }) {
  const phase = useModeStore(state => state.phase);
  const mode = useModeStore(state => state.mode);
  useEffect(() => { document.documentElement.dataset.mode = mode; }, [mode]);

  const play = useCallback((stage) => {
    const { commit, settle } = useModeStore.getState();
    const leaving = phase === 'out';
    const next = leaving ? commit : settle;
    const lines = gsap.utils.toArray('[data-mode-swap]', stage);
    // Away from the Hero (or with reduced motion) nothing flies: the words are simply new.
    if (reduced || useScrollStore.getState().storyChapter !== 'hero') {
      const fade = gsap.fromTo(lines, { opacity: leaving ? 1 : 0 }, { opacity: leaving ? 0 : 1, duration: 0.1, ease: 'none', clearProps: leaving ? '' : 'opacity', onComplete: next });
      return () => fade.kill();
    }
    const box = stage.querySelector('[data-story-anchor="portal"]').getBoundingClientRect();
    const hole = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    stage.dataset.swapping = '';
    const split = SplitText.create(lines, { type: 'words,chars', aria: 'none' });
    const draw = createWell(split.chars, hole);
    const run = { t: 0 };
    const finish = () => { split.revert(); modePulse.value = leaving ? 0.9 : 0; next(); };
    draw(0, leaving ? 1 : -1);
    const fall = gsap.to(run, {
      t: 1, duration: leaving ? OUT : IN, ease: 'none', onComplete: finish,
      onUpdate: () => {
        draw(run.t, leaving ? 1 : -1);
        // The disk brightens as it feeds and calms as it gives the words back.
        modePulse.value = 0.9 * (leaving ? run.t ** 3 : (1 - run.t) ** 2);
      },
    });
    // The first scrolled pixel hands the Hero to the scene: finish at once, words in place.
    const unsubscribe = useScrollStore.subscribe((state) => { if (state.storyChapter !== 'hero') fall.progress(1); });
    return () => { unsubscribe(); fall.kill(); split.revert(); modePulse.value = 0; delete stage.dataset.swapping; };
  }, [phase, reduced]);

  useGSAPSetup(() => (phase === 'idle' ? undefined : play(scope.current)), { scope, dependencies: [phase, play], revertOnUpdate: true });
}
