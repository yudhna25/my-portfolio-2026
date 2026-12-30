import { MODES } from '@/data/modes';
import { useModeStore } from '@/stores/useModeStore';

export const navigationSections = [
  { id: 'hero', key: 'hero' },
  { id: 'about', key: 'about' },
  { id: 'skills', key: 'skills' },
  { id: 'education', key: 'education' },
  { id: 'achievements', key: 'achievements' },
  { id: 'experience', key: 'experience' },
  { id: 'work', key: 'works' },
  { id: 'transmission', key: 'contact' },
];

const byId = Object.fromEntries(navigationSections.map(section => [section.id, section]));
const orders = Object.fromEntries(Object.entries(MODES).map(([mode, { sections }]) => [mode, sections.map(id => byId[id])]));

/** The chapters in the order the current mode visits them. */
export const useNavigationSections = () => useModeStore(state => orders[state.mode]);
