import type { RequestConfig } from 'next-intl/server';
import { expect, it, vi } from 'vitest';
import en from '../../messages/en.json';
import es from '../../messages/es.json';
import getConfig from './request';

vi.mock('next-intl/server', () => ({
  getRequestConfig: (config: unknown) => config,
}));

const resolveConfig = getConfig as unknown as (params: {
  requestLocale: Promise<string | undefined>;
}) => Promise<RequestConfig>;

it.each([
  ['en', 'en', en],
  ['es', 'es', es],
  ['fr', 'es', es],
  [undefined, 'es', es],
])(
  'resolves the requested locale %s to %s',
  async (requested, locale, messages) => {
    const config = await resolveConfig({
      requestLocale: Promise.resolve(requested),
    });
    expect(config).toEqual({ locale, messages });
  },
);
