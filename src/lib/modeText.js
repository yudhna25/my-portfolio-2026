// Words of a mode. The default mode speaks through the Hero's own lines.
export const modeName = (t, mode) => t(mode === 'ux' ? 'hero.tagline' : `modes.${mode}.name`);
export const modeIntro = (t, mode) => t(mode === 'ux' ? 'hero.subTagline' : `modes.${mode}.intro`);
