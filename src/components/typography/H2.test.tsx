import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import H2 from './H2';

it('renders a level 2 heading with its attributes', () => {
  render(<H2 id="best">Best junction</H2>);
  expect(
    screen.getByRole('heading', { level: 2, name: 'Best junction' }),
  ).toHaveAttribute('id', 'best');
});
