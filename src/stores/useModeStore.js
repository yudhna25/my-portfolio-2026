/* global __DRAFT_MODES__ */
import { create } from 'zustand';
import { availableModes } from '../data/modes.js';
import { DEFAULT_MODE, resolveMode } from '../lib/modeUrl.js';

const KEY = 'stellar-mode';
const drafts = typeof __DRAFT_MODES__ !== 'undefined' && __DRAFT_MODES__;
export const AVAILABLE_MODES = availableModes(drafts);

const remembered = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const remember = mode => { try { localStorage.setItem(KEY, mode); } catch { /* The address still carries it. */ } };

// Code of a mode loads on demand, once. The switch waits for it before anything moves.
const loaders = { video: () => import('../modes/video/mode-video.js') };
const loaded = new Map();
export function loadMode(mode) {
  if (!loaders[mode]) return Promise.resolve();
  if (!loaded.has(mode)) loaded.set(mode, loaders[mode]().catch(error => { loaded.delete(mode); throw error; }));
  return loaded.get(mode);
}

const initial = typeof location === 'undefined' ? DEFAULT_MODE : resolveMode({ search: location.search, stored: remembered(), allowed: AVAILABLE_MODES });

/**
 * mode: what the page shows. target: what was last chosen, differs from mode while switching.
 * phase: idle -> out (text falls into the hole) -> in (new text pours out) -> idle.
 */
export const useModeStore = create((set, get) => ({
  mode: initial,
  target: initial,
  phase: 'idle',
  failed: false,
  request: async (target) => {
    if (!AVAILABLE_MODES.includes(target) || target === get().target) return;
    set({ target, failed: false });
    try {
      await loadMode(target);
      if (get().target === target && get().mode !== target && get().phase === 'idle') set({ phase: 'out' });
    } catch {
      if (get().target === target) set({ target: get().mode, failed: true });
    }
  },
  // Chosen from the menu, which covers the page: swap out of sight, then pour the words out.
  jump: async (target) => {
    if (!AVAILABLE_MODES.includes(target) || target === get().mode) return;
    set({ target, failed: false });
    try {
      await loadMode(target);
      if (get().target === target) get().commit();
    } catch {
      if (get().target === target) set({ target: get().mode, failed: true });
    }
  },
  // Everything has fallen in: the last choice becomes the page.
  commit: () => {
    const mode = get().target;
    remember(mode);
    set({ mode, phase: 'in' });
  },
  // A choice made while the text was pouring out starts the next switch.
  settle: () => {
    const { mode, target } = get();
    if (mode === target) { set({ phase: 'idle' }); return; }
    set({ phase: 'idle', target: mode });
    get().request(target);
  },
  // Back and Forward: the address decides, with no show.
  adopt: (search) => {
    const mode = resolveMode({ search, allowed: AVAILABLE_MODES });
    if (mode !== get().mode) set({ mode, target: mode, phase: 'idle', failed: false });
  },
}));

if (initial !== DEFAULT_MODE) loadMode(initial).catch(() => useModeStore.setState({ mode: DEFAULT_MODE, target: DEFAULT_MODE, failed: true }));
