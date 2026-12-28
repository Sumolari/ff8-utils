import type { ComponentType } from 'preact';
import type { Page } from '@/i18n/routes';

interface PageParts {
  Content: ComponentType;
  /** The dialog of a phone with the details of an entry. */
  Details?: ComponentType;
}

// Each page is a separate file for the browser, with the name of the page. The first page of a visit
// loads with the HTML (integrations/module-preload.ts), and the other ones when the browser is free.
const FILES = import.meta.glob<PageParts>('./pages/*.tsx');
const loaded = new Map<Page, PageParts>();

export const isPageLoaded = (page: Page) => loaded.has(page);
export const loadPage = async (page: Page) => {
  if (!isPageLoaded(page))
    loaded.set(page, await FILES[`./pages/${page}.tsx`]());
};
export const partsOf = (page: Page) => {
  const parts = loaded.get(page);
  if (!parts) throw new Error(`The page ${page} is not loaded.`);
  return parts;
};
