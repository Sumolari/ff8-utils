import en from './messages/en.json';
import es from './messages/es.json';
import type { Language } from './routes';

export type Messages = typeof en;

// Only the build uses these texts: the browser gets the ones of the page, in one language.
export const MESSAGES: Record<Language, Messages> = { en, es };
