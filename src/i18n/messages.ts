import en from './messages/en.json';
import es from './messages/es.json';
import enNames from './names/en.json';
import esNames from './names/es.json';
import type { Language } from './routes';

export type Messages = typeof en & typeof enNames;

// Only the build uses these texts: the browser gets the ones of the page, in one language.
export const MESSAGES: Record<Language, Messages> = {
  en: { ...en, ...enNames },
  es: { ...es, ...esNames },
};
