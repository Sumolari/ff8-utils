import { useEffect, useRef } from 'preact/hooks';

/** The user can scroll fast across many pictures, and only the ones that stay on the screen need their model. */
const DELAY = 400;

const requested = new Set<string>();
const timeouts = new Map<Element, ReturnType<typeof setTimeout>>();
const urls = new Map<Element, string>();

const savesData = () =>
  (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;

function prefetch(url: string) {
  if (requested.has(url)) return;
  requested.add(url);
  // The first dialog also needs the code of the viewer. The dialog shows the error if it does not load.
  import('./model-viewer').catch(() => {});
  const link = document.createElement('link');
  if (link.relList.supports('prefetch')) {
    link.rel = 'prefetch';
    link.as = 'fetch';
    link.crossOrigin = 'anonymous';
    link.href = url;
    document.head.append(link);
    return;
  }
  // Safari does not have these links.
  fetch(url, { priority: 'low' }).catch(() => requested.delete(url));
}

function stop(element: Element) {
  clearTimeout(timeouts.get(element));
  timeouts.delete(element);
}

let observer: IntersectionObserver | undefined;
const getObserver = () => {
  observer ??= new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      stop(target);
      if (!isIntersecting) continue;
      const load = () => prefetch(urls.get(target) as string);
      timeouts.set(target, setTimeout(load, DELAY));
    }
  });
  return observer;
};

/** The browser gets the 3D model with a low priority while the element is on the screen. */
export function useModelPrefetch<Target extends Element>(url?: string) {
  const ref = useRef<Target>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || !url || savesData() || !('IntersectionObserver' in window))
      return;
    urls.set(element, url);
    getObserver().observe(element);
    return () => {
      getObserver().unobserve(element);
      stop(element);
      urls.delete(element);
    };
  }, [url]);
  return ref;
}
