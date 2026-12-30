// The showcase mode in the address. `ux` is the default and never shows in the URL.
export const DEFAULT_MODE = 'ux';

/** Which mode to open: the address wins, then the last choice, then the default. */
export function resolveMode({ search = '', stored = null, allowed }) {
  const asked = new URLSearchParams(search).get('mode');
  return [asked, stored].find(id => id && allowed.includes(id)) ?? DEFAULT_MODE;
}

/** The same address (path, query and hash) carrying `mode`. */
export function withMode(href, mode) {
  const url = new URL(href, 'https://local.invalid');
  if (mode === DEFAULT_MODE) url.searchParams.delete('mode');
  else url.searchParams.set('mode', mode);
  return url.pathname + url.search + url.hash;
}
