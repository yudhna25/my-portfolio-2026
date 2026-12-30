// The showcase modes. `draft` modes open everywhere but on the production site, until Jue
// has real work to show in them. Words live in i18n (modes.<id>).
// `sections` is the order the menu, the header and the star map follow.
export const MODES = {
  ux: { status: 'live', sections: ['hero', 'about', 'skills', 'education', 'achievements', 'experience', 'work', 'transmission'] },
  video: { status: 'draft', sections: ['hero', 'about', 'education', 'achievements', 'experience', 'work', 'skills', 'transmission'] },
  '3d': { status: 'planned', sections: [] },
};

export const MODE_IDS = Object.keys(MODES);
export const availableModes = (drafts = false) => MODE_IDS.filter(id => MODES[id].status === 'live' || drafts && MODES[id].status === 'draft');
