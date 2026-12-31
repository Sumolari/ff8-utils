import type { Language } from '@/i18n/routes';
import type { Edition } from '@/logic/edition';
import de from './editions/de.json';
import en from './editions/en.json';
import es from './editions/es.json';
import fr from './editions/fr.json';
import it from './editions/it.json';
import ja from './editions/ja.json';

// Only the build uses this file: the browser gets the edition of its language with the texts.
export const EDITION_OF = { de, en, es, fr, it, ja } as unknown as Record<
  Language,
  Edition
>;
export const EDITIONS = Object.values(EDITION_OF);
