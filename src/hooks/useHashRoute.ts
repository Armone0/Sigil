import { useCallback, useEffect, useState } from 'react';

export type Route = 'home' | 'forge' | 'seal' | 'construction' | 'editor' | 'grimoire' | 'script' | 'letter';
const ROUTES: Route[] = ['home', 'forge', 'seal', 'construction', 'editor', 'grimoire', 'script', 'letter'];

function parse(): Route {
  const h = window.location.hash.replace(/^#\/?/, '').split(/[?&]/)[0];
  // Old address of the pair / birth / sticker page → its new home.
  if (h === 'special') {
    history.replaceState(null, '', '#forge?mode=pair');
    return 'forge';
  }
  return (ROUTES as string[]).includes(h) ? (h as Route) : 'home';
}

/** A query value from the hash, e.g. mode in #forge?mode=pair. */
export function hashParam(name: string): string | null {
  const q = window.location.hash.split('?')[1];
  return q ? new URLSearchParams(q).get(name) : null;
}

/** Remember a sub-tab in the address without leaving the page (no hashchange). */
export function setHashParam(route: Route, name: string, value: string | null) {
  const q = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
  if (value === null) q.delete(name);
  else q.set(name, value);
  const qs = q.toString();
  history.replaceState(null, '', `#${route}${qs ? `?${qs}` : ''}`);
}

/** Minimal hash router — no extra dependency needed. */
export function useHashRoute() {
  const [route, setRoute] = useState<Route>(parse);
  useEffect(() => {
    const on = () => setRoute(parse());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const navigate = useCallback((to: Route) => {
    const hash = `#${to}`;
    if (window.location.hash !== hash) window.location.hash = hash;
    setRoute(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);
  return { route, navigate };
}
