import { getLocale } from 'next-intl/server';
import { describe, expect, it, vi } from 'vitest';
import { GET as getLocalizedJunctions } from './[lang]/junctions/route';
import { GET as getLocalizedRoot } from './[lang]/route';
import { GET as getEnlaces } from './enlaces/route';
import { GET as getJunctions } from './junctions/route';

vi.mock('next-intl/server', () => ({ getLocale: vi.fn() }));

const permanentRedirectTo = (path: string) =>
  expect.objectContaining({
    digest: expect.stringMatching(
      new RegExp(`^NEXT_REDIRECT;[a-z]+;${path};308;`),
    ),
  });

describe('route handlers', () => {
  it('redirect /junctions to the English table', async () => {
    await expect(getJunctions()).rejects.toEqual(
      permanentRedirectTo('/en/junctions/all'),
    );
  });

  it('redirect /enlaces to the Spanish table', async () => {
    await expect(getEnlaces()).rejects.toEqual(
      permanentRedirectTo('/es/enlaces/todos'),
    );
  });

  it.each([
    ['en', '/en/junctions/all'],
    ['es', '/es/enlaces/todos'],
  ])('redirect the %s index routes to the table', async (locale, path) => {
    vi.mocked(getLocale).mockResolvedValue(locale);

    await expect(getLocalizedRoot()).rejects.toEqual(permanentRedirectTo(path));
    await expect(getLocalizedJunctions()).rejects.toEqual(
      permanentRedirectTo(path),
    );
  });
});
