import type { Element } from '@/models/element';

const FILES = import.meta.glob<string>(
  './icons/{earth,fire,holy,ice,poison,thunder,water,wind}.svg',
  { query: '?raw', import: 'default', eager: true },
);
const WIDTH = 1;

const attributeOf = (svg: string, name: string) =>
  svg.match(new RegExp(` ${name}="([^"]+)"`))?.[1];

/** A black line around the shape of the icon of an element. The icon must be over it, with the same size. */
export function ElementOutline({ element }: { element: Element }) {
  const svg = FILES[`./icons/${element}.svg`];
  const line = Number(attributeOf(svg, 'stroke-width') ?? 0);
  return (
    <svg aria-hidden="true" viewBox={attributeOf(svg, 'viewBox')}>
      <path
        d={attributeOf(svg, 'd')}
        fill="none"
        stroke="#000"
        stroke-width={line + 2 * WIDTH}
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}
