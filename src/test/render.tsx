import { render } from '@testing-library/preact';
import userEvent from '@testing-library/user-event';
import { App } from '@/components/app';
import { loadDialogs } from '@/components/late-dialogs';
import { loadPage } from '@/components/page-parts';
import { MESSAGES } from '@/i18n/messages';
import { type Language, PAGES, type Page } from '@/i18n/routes';

await Promise.all([loadDialogs(), ...PAGES.map(loadPage)]);

export const renderPage = (page: Page, language: Language = 'en') => ({
  user: userEvent.setup(),
  ...render(
    <App language={language} page={page} messages={MESSAGES[language]} />,
  ),
});
