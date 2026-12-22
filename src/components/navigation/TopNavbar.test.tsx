import { screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { PathnameContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime';
import { describe, expect, it } from 'vitest';
import type { Locale } from '@/i18n/routing';
import { renderWithProviders } from '@/test/render';
import TopNavbar from './TopNavbar';

const renderAt = (locale: Locale, pathname: string) =>
  renderWithProviders(
    <PathnameContext.Provider value={pathname}>
      <TopNavbar />
    </PathnameContext.Provider>,
    { locale },
  );

const openMenu = async (user: UserEvent, name: string) => {
  await user.click(screen.getByRole('button', { name }));
  const menu = await screen.findByRole('menu');
  return within(menu)
    .getAllByRole('menuitem')
    .map((item) => [
      item.textContent,
      (item.closest('a') ?? item.querySelector('a'))?.getAttribute('href'),
    ]);
};

describe('TopNavbar', () => {
  it('shows the title and the link to the source code', () => {
    renderAt('en', '/en/junctions/all');

    expect(screen.getByText('Final Fantasy VIII Utils')).toBeInTheDocument();
    expect(screen.getByText('Github').closest('a')).toHaveAttribute(
      'href',
      'https://github.com/Sumolari/ff8-utils',
    );
  });

  it('links to the English pages', async () => {
    const { user } = renderAt('en', '/en/junctions/all');
    expect(await openMenu(user, 'Junctions')).toEqual([
      ['All junctions', '/en/junctions/all'],
      ['Best junctions', '/en/junctions/best'],
      ['Junctions builder', '/en/junctions/builder'],
    ]);
  });

  it('links to the Spanish pages', async () => {
    const { user } = renderAt('es', '/es/enlaces/todos');
    expect(await openMenu(user, 'Enlaces')).toEqual([
      ['Todos los enlaces', '/es/enlaces/todos'],
      ['Mejores enlaces', '/es/enlaces/mejores'],
      ['Simulador de enlaces', '/es/junctions/builder'],
    ]);
  });

  it('links to the current page in each language', async () => {
    const { user } = renderAt('en', '/en/junctions/best');
    expect(await openMenu(user, 'Language')).toEqual([
      ['Español', '/es/enlaces/mejores'],
      ['EnglishCurrent language', '/en/junctions/best'],
    ]);
  });

  it('names the open menu after its button', async () => {
    const { user } = renderAt('en', '/en/junctions/all');
    await openMenu(user, 'Junctions');
    expect(screen.getByRole('menu')).toHaveAccessibleName('Junctions');
  });
});
