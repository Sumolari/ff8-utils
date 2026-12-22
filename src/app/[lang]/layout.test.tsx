import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import en from '../../../messages/en.json';
import LocaleLayout, { generateMetadata } from './layout';

vi.mock('next-intl/server', () => ({
  getMessages: async () => en,
  getTranslations:
    async ({ namespace }: { namespace: 'LocaleLayout' }) =>
    (key: keyof (typeof en)['LocaleLayout']) =>
      en[namespace][key],
}));

vi.mock('next-intl', async (importOriginal) => {
  const original = await importOriginal<typeof import('next-intl')>();
  return {
    ...original,
    NextIntlClientProvider: (
      props: Parameters<typeof original.NextIntlClientProvider>[0],
    ) => <original.NextIntlClientProvider {...props} locale="en" />,
  };
});

vi.mock('@/components/navigation/TopNavbar', () => ({
  default: () => <nav>navbar</nav>,
}));

const params = Promise.resolve({ lang: 'en' });

describe('LocaleLayout', () => {
  it('shows the navigation bar and the page content', async () => {
    const html = renderToStaticMarkup(
      await LocaleLayout({ children: <p>content</p>, params }),
    );
    const page = new DOMParser().parseFromString(html, 'text/html');

    expect(page.documentElement.lang).toBe('en');
    expect(page.documentElement.className).toBe('dark');
    expect(page.querySelector('nav')?.textContent).toBe('navbar');
    expect(page.querySelector('main')?.textContent).toBe('content');
  });

  it('has a translated title and description', async () => {
    expect(await generateMetadata({ params })).toEqual({
      title: en.LocaleLayout.title,
      description: en.LocaleLayout.description,
    });
  });
});
