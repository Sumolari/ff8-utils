import { EDITION_OF } from '@/data/editions';
import type { Edition } from '@/logic/edition';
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

export type Messages = typeof en &
  typeof enNames & {
    /** The differences of the discs of the language. */
    edition: Edition;
  };

// Only the build uses these texts: the browser gets those of the page, and `loadMessages` gets the other ones.
export const MESSAGES: Record<Language, Messages> = {
  en: { ...en, ...enNames, edition: EDITION_OF.en },
  es: { ...es, ...esNames, edition: EDITION_OF.es },
  fr: { ...fr, ...frNames, edition: EDITION_OF.fr },
  de: { ...de, ...deNames, edition: EDITION_OF.de },
  it: { ...it, ...itNames, edition: EDITION_OF.it },
  ja: { ...ja, ...jaNames, edition: EDITION_OF.ja },
};
