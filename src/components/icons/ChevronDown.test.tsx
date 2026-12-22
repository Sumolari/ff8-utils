import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ChevronDown } from './ChevronDown';

const renderIcon = (props: Partial<Parameters<typeof ChevronDown>[0]> = {}) =>
  render(
    <ChevronDown fill="red" size={16} {...props} />,
  ).container.querySelector('svg');

describe('ChevronDown', () => {
  it('uses the size and the color, and is hidden from assistive technology', () => {
    const icon = renderIcon();
    expect(icon).toHaveAttribute('width', '16');
    expect(icon).toHaveAttribute('height', '16');
    expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(icon?.querySelector('path')).toHaveAttribute('stroke', 'red');
  });

  it('uses the width and the height when the size is zero', () => {
    const icon = renderIcon({ size: 0, width: 10, height: 12 });
    expect(icon).toHaveAttribute('width', '10');
    expect(icon).toHaveAttribute('height', '12');
  });

  it('is 24 pixels by default', () => {
    const icon = renderIcon({ size: 0 });
    expect(icon).toHaveAttribute('width', '24');
    expect(icon).toHaveAttribute('height', '24');
  });
});
