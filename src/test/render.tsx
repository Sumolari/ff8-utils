import { NextUIProvider } from '@nextui-org/react';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { SpellSelectionProvider } from '@/context/SpellSelectionContext';
import type { Locale } from '@/i18n/routing';
import en from '../../messages/en.json';
import es from '../../messages/es.json';

const messagesByLocale = { en, es };

export function renderWithProviders(
  ui: ReactNode,
  { locale = 'en' }: { locale?: Locale } = {},
) {
  const user = userEvent.setup();

  const view = render(
    <NextUIProvider disableAnimation>
      <NextIntlClientProvider
        locale={locale}
        messages={messagesByLocale[locale]}
        onError={(error) => {
          throw error;
        }}
      >
        <SpellSelectionProvider>{ui}</SpellSelectionProvider>
      </NextIntlClientProvider>
    </NextUIProvider>,
  );

  return { user, ...view };
}
