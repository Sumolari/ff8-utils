import { expect, it } from 'vitest';
import { assetUrl, hashedPath } from './asset-url';

it('puts the hash of a file before its extension', () => {
  const hashes = { '/pictures/small/bg.1.webp': 'aB3_-x9Z' };
  expect(hashedPath('/pictures/small/bg.1.webp', hashes)).toBe(
    '/pictures/small/bg.1.aB3_-x9Z.webp',
  );
  expect(hashedPath('/favicon.ico', hashes)).toBe('/favicon.ico');
});

it('keeps the names outside a build', () => {
  expect(assetUrl('/icon.svg')).toBe('/icon.svg');
});
