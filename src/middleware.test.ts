// @vitest-environment node
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import middleware from './middleware';

const ORIGIN = 'http://localhost:3000';

const request = (path: string, acceptLanguage = 'es') =>
  middleware(
    new NextRequest(`${ORIGIN}${path}`, {
      headers: { 'accept-language': acceptLanguage },
    }),
  );

describe('middleware', () => {
  it.each([
    ['en', '/en'],
    ['es', '/es'],
    ['fr', '/es'],
  ])('redirects / to the locale for the language %s', (language, path) => {
    expect(request('/', language).headers.get('location')).toBe(
      `${ORIGIN}${path}`,
    );
  });

  it('redirects an internal path to its localized path', () => {
    expect(request('/es/junctions/all').headers.get('location')).toBe(
      `${ORIGIN}/es/enlaces/todos`,
    );
  });

  it('rewrites a localized path to its internal path', () => {
    const response = request('/es/enlaces/mejores');
    expect(response.headers.get('location')).toBeNull();
    expect(response.headers.get('x-middleware-rewrite')).toBe(
      `${ORIGIN}/es/junctions/best`,
    );
  });
});
