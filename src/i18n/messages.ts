import de from './messages/de.json';
import en from './messages/en.json';
import es from './messages/es.json';
import fr from './messages/fr.json';
import it from './messages/it.json';
import ja from './messages/ja.json';
import deNames from './names/de.json';
import enNames from './names/en.json';
import esNames from './names/es.json';
import frNames from './names/fr.json';
import itNames from './names/it.json';
import jaNames from './names/ja.json';
import type { Language } from './routes';

export type Messages = typeof en & typeof enNames;

// Only the build uses these texts: the browser gets those of the page, and `loadMessages` gets the other ones.
export const MESSAGES: Record<Language, Messages> = {
  en: { ...en, ...enNames },
  es: { ...es, ...esNames },
  fr: { ...fr, ...frNames },
  de: { ...de, ...deNames },
  it: { ...it, ...itNames },
  ja: { ...ja, ...jaNames },
};
