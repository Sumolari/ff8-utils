import { useMemo } from 'preact/hooks';
import type { Messages } from '@/i18n/messages';
import type { Language, Page } from '@/i18n/routes';
import { prepare } from '@/state/prepare';
import { App } from './app';

interface Props {
  language: Language;
  page: Page;
  /** In JSON, because the browser reads it more quickly than an object in the format of Astro. */
  messages: string;
}

// The page starts after this task, because `client:start` waits for a later one.
if (typeof document !== 'undefined')
  setTimeout(() => prepare(document.documentElement.lang as Language));

/** The start of the site in the browser. */
export function Island({ language, page, messages }: Props) {
  const texts = useMemo((): Messages => JSON.parse(messages), [messages]);
  return <App language={language} page={page} messages={texts} />;
}
