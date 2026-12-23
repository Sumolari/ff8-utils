import { render } from '@testing-library/preact';
import userEvent from '@testing-library/user-event';
import { App } from '@/components/app';
import { MESSAGES } from '@/i18n/messages';
import type { Language, Page } from '@/i18n/routes';

export const renderPage = (page: Page, language: Language = 'en') => ({
  user: userEvent.setup(),
  ...render(
    <App language={language} page={page} messages={MESSAGES[language]} />,
  ),
});
