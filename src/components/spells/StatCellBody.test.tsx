import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BaseStat, ElementalStat, StatusStat } from '@/models/stat';
import { buildMaxStats } from '@/test/maxStats';
import { renderWithProviders } from '@/test/render';
import magic from '../../../data/magic.json';
import StatCellBody from './StatCellBody';

const getBar = (container: HTMLElement) =>
  container.querySelector('[style*="width"]');

describe('StatCellBody', () => {
  it('shows a base stat with a bar relative to the maximum', () => {
    const { container } = renderWithProviders(
      <StatCellBody
        columnKey={BaseStat.hp}
        maxStats={buildMaxStats({ hp: 1200 })}
        spellStats={magic.aero}
      />,
    );

    expect(screen.getByText('300')).toBeInTheDocument();
    expect(getBar(container)).toHaveStyle({ width: '25%' });
  });

  it('shows the average and the translated names of an elemental stat', () => {
    const { container } = renderWithProviders(
      <StatCellBody
        columnKey={ElementalStat.def}
        maxStats={buildMaxStats({ elemDef: 160 })}
        spellStats={magic.flare}
      />,
    );

    expect(screen.getByText('80')).toBeInTheDocument();
    expect(screen.getByText('Fire, Ice, Thunder')).toBeInTheDocument();
    expect(getBar(container)).toHaveStyle({ width: '50%' });
  });

  it('shows N/A when the spell has no values for the stat', () => {
    renderWithProviders(
      <StatCellBody
        columnKey={StatusStat.atk}
        maxStats={buildMaxStats()}
        spellStats={magic.aero}
      />,
    );

    expect(screen.getByText('N/A')).toBeInTheDocument();
  });

  it.each([BaseStat.hp, ElementalStat.def])(
    'shows the leading node, the children and the trailing node for %s',
    (stat) => {
      const { container } = renderWithProviders(
        <StatCellBody
          columnKey={stat}
          maxStats={buildMaxStats()}
          spellStats={magic.aero}
          leadingNode={<span>before</span>}
          trailingNode={<span>after</span>}
        >
          name
        </StatCellBody>,
      );

      expect(container).toHaveTextContent(/before\s*name \d+\s*after/);
    },
  );
});
