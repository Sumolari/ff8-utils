import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import { FORMATS } from '@/i18n/format';
import type { Messages } from '@/i18n/messages';
import type { Language } from '@/i18n/routes';

interface PageTexts {
  language: Language;
  messages: Messages;
}

export const PageContext = createContext<PageTexts | null>(null);

export const usePage = () => {
  const page = useContext(PageContext);
  if (!page) throw new Error('There is no PageContext around this component.');
  return page;
};

export const useMessages = () => usePage().messages;

/** The functions that write the numbers in the language of the page. */
export const useFormats = () => FORMATS[usePage().language];
