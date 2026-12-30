// Everything the Video Editor mode needs, loaded only when it is chosen.
import { i18n } from '@/i18n/config';
import vi from '@/i18n/locales/vi/video.json';
import en from '@/i18n/locales/en/video.json';

i18n.addResourceBundle('vi', 'video', vi, true, true);
i18n.addResourceBundle('en', 'video', en, true, true);

export { VideoChapters } from './VideoChapters';
export { VideoWorld } from './VideoWorld';
