import type { Messages } from './messages';
import type { Language } from './routes';

/** Gets the texts of a language that the page does not have. The browser keeps the files. */
export const loadMessages = async (language: Language): Promise<Messages> => {
  const [messages, names] = await Promise.all([
    import(`./messages/${language}.json`),
    import(`./names/${language}.json`),
  ]);
  return { ...messages.default, ...names.default };
};
