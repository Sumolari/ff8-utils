// Draw the board of the match simulator: a green felt mat for card games, on a transparent background.
// The mat is an SVG image, and its filters compute the fibers, so it is sharp at all sizes.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ICONS = join(import.meta.dirname, '../../src/components/icons');
const HEIGHT = 1140;
const CELLS = 996;
const CELL = CELLS / 3;
const LINE = 5;
const MARGIN = 12;
const TOOTH = { width: 11, depth: 6.5 };
const GREEN = '#17935f';
const INK = '#0f211b';

/** The lengths of a mat with corners: from its side to its frame, and the radius of the corners. */
const CORNER = { side: 50, radius: 92, icon: 54, iconInset: 30 };
const FRAME_INSET = 42;

function edge(width: number): string {
  const side = (length: number, turn: (x: number, y: number) => number[]) => {
    const count = Math.round(length / TOOTH.width);
    const half = Number((length / count / 2).toFixed(3));
    const tooth = [turn(half, TOOTH.depth), turn(half, -TOOTH.depth)];
    return `l${tooth.flat().join(' ')}`.repeat(count);
  };
  const [w, h] = [width - 2 * MARGIN, HEIGHT - 2 * MARGIN];
  return [
    `M${MARGIN} ${MARGIN}`,
    side(w, (x, y) => [x, y]),
    side(h, (x, y) => [-y, x]),
    side(w, (x, y) => [-x, -y]),
    side(h, (x, y) => [y, -x]),
    'z',
  ].join('');
}

function cells(width: number): string {
  const [left, top] = [(width - CELLS) / 2, (HEIGHT - CELLS) / 2];
  const inner = [CELL, 2 * CELL].map(
    (at) => `M${left + at} ${top}v${CELLS}M${left} ${top + at}h${CELLS}`,
  );
  return `M${left} ${top}h${CELLS}v${CELLS}h${-CELLS}z${inner.join('')}`;
}

function frame(width: number, hasCorners: boolean): string {
  if (!hasCorners) {
    const [w, h] = [width - 2 * FRAME_INSET, HEIGHT - 2 * FRAME_INSET];
    return `M${FRAME_INSET} ${FRAME_INSET}h${w}v${h}h${-w}z`;
  }
  const { side, radius } = CORNER;
  const across = width - 2 * (side + radius);
  const down = HEIGHT - 2 * (FRAME_INSET + radius);
  const corner = (x: number, y: number) =>
    `a${radius} ${radius} 0 0 0 ${x * radius} ${y * radius}`;
  return [
    `M${side + radius} ${FRAME_INSET}`,
    `h${across}${corner(1, 1)}`,
    `v${down}${corner(-1, 1)}`,
    `h${-across}${corner(-1, -1)}`,
    `v${-down}${corner(1, -1)}z`,
  ].join('');
}

function cornerIcon(name: string, corner: number, width: number): string {
  const { side, icon, iconInset } = CORNER;
  const inset = [side + iconInset, FRAME_INSET + iconInset];
  const x = (corner % 2 ? width - inset[0] : inset[0]) - icon / 2;
  const y = (corner < 2 ? inset[1] : HEIGHT - inset[1]) - icon / 2;
  return readFileSync(join(ICONS, `${name}.svg`), 'utf8')
    .trim()
    .replace(
      '<svg xmlns="http://www.w3.org/2000/svg"',
      `<svg x="${x}" y="${y}" width="${icon}" height="${icon}" color="${INK}"`,
    );
}

/**
 * The creases of two noises, one for each direction, are the fibers, and a third noise bends them.
 * The difference between their height and the height of their upper left side is the light.
 */
const FELT = `
<feTurbulence type="turbulence" baseFrequency=".05 .3" numOctaves="2" seed="4" result="across"/>
<feTurbulence type="turbulence" baseFrequency=".3 .05" numOctaves="2" seed="9" result="down"/>
<feBlend in="across" in2="down" mode="darken" result="fibers"/>
<feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="2" result="bend"/>
<feDisplacementMap in="fibers" in2="bend" scale="18" xChannelSelector="R" yChannelSelector="G"/>
<feColorMatrix values="1.6 0 0 0 0 1.6 0 0 0 0 1.6 0 0 0 0 0 0 0 0 1" result="height"/>
<feOffset dx="1.2" dy="1.2"/>
<feColorMatrix values="-1 0 0 0 1 0 -1 0 0 1 0 0 -1 0 1 0 0 0 0 1" result="depth"/>
<feComposite in="height" in2="depth" operator="arithmetic" k2=".2" k3=".2" k4=".3" result="relief"/>
<feComposite in="relief" in2="height" operator="arithmetic" k2="1" k3=".15" k4="-.05" result="light"/>
<feComposite in="SourceGraphic" in2="light" operator="arithmetic" k1="2"/>
<feComposite in2="SourceAlpha" operator="in"/>`;

function drawMat(width: number, icons: string[]): string {
  const lines = cells(width) + frame(width, icons.length > 0);
  const corners = icons.map((name, i) => cornerIcon(name, i, width)).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${HEIGHT}">
<defs>
<path id="mat" d="${edge(width)}"/>
<radialGradient id="shade" r=".75"><stop offset=".4" stop-opacity="0"/><stop offset="1" stop-opacity=".22"/></radialGradient>
<filter id="blur"><feGaussianBlur stdDeviation="3"/></filter>
<filter id="felt" x="0" y="0" width="${width}" height="${HEIGHT}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">${FELT}
</filter>
</defs>
<use href="#mat" x="3" y="4" opacity=".6" filter="url(#blur)"/>
<g filter="url(#felt)">
<use href="#mat" fill="${GREEN}"/>
<use href="#mat" fill="url(#shade)"/>
<g opacity=".92">
<path d="${lines}" fill="none" stroke="${INK}" stroke-width="${LINE}"/>
${corners}
</g>
</g>
</svg>
`;
}

/**
 * The styles of `arena-board.module.css` have the same sizes: the nine cells are the 996 x 996 units in the
 * middle. The square mat is for narrow screens, and it does not have space for the corners.
 */
export const MATS: Record<string, string> = {
  'card-board.svg': drawMat(1492, ['fire', 'ice', 'thunder', 'water']),
  'card-board-square.svg': drawMat(HEIGHT, []),
};
