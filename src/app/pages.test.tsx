import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '@/test/render';
import AllJunctionsPage from './[lang]/junctions/all/page';
import BestJunctionsPage from './[lang]/junctions/best/page';
import JunctionsBuilderPage from './[lang]/junctions/builder/page';
import { Providers } from './providers';

describe('pages', () => {
  it.each([
    ['all junctions', AllJunctionsPage, 'Junctions', 'Enlaces', 1],
    ['best junctions', BestJunctionsPage, 'Best junction', 'Mejor enlace', 13],
    [
      'junctions builder',
      JunctionsBuilderPage,
      'Junctions builder',
      'Simulador de enlaces',
      0,
    ],
  ])(
    'show the title, the filter and the content of %s',
    (_name, Page, enTitle, esTitle, tables) => {
      const english = renderWithProviders(<Page />);
      expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
        enTitle,
      );
      expect(
        screen.getByRole('button', { name: 'Filter spells' }),
      ).toBeInTheDocument();
      expect(screen.queryAllByRole('grid')).toHaveLength(tables);
      english.unmount();

      renderWithProviders(<Page />, { locale: 'es' });
      expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
        esTitle,
      );
    },
  );
});

describe('Providers', () => {
  it('show their children', () => {
    renderWithProviders(<Providers>content</Providers>);
    expect(screen.getByText('content')).toBeInTheDocument();
  });
});
