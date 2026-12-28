import { expect, it } from 'vitest';
import { assetUrl, hashedPath } from './asset-url';

it('puts the hash of a file before its extension', () => {
  const hashes = { '/pictures/small/': 'aB3_-x9Z', '/photo.svg': 'Q2w_e4R-' };
  expect(hashedPath('/pictures/small/bg.1.webp', hashes)).toBe(
    '/pictures/small/bg.1.aB3_-x9Z.webp',
  );
  expect(hashedPath('/photo.svg', hashes)).toBe('/photo.Q2w_e4R-.svg');
  expect(hashedPath('/favicon.ico', hashes)).toBe('/favicon.ico');
});

it('keeps the names outside a build', () => {
  expect(assetUrl('/icon.svg')).toBe('/icon.svg');
});
