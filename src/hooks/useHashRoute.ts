import { useCallback, useEffect, useState } from 'react';

export type Route = 'home' | 'forge' | 'seal' | 'construction' | 'editor' | 'grimoire' | 'script' | 'letter' | 'special';
const ROUTES: Route[] = ['home', 'forge', 'seal', 'construction', 'editor', 'grimoire', 'script', 'letter', 'special'];

function parse(): Route {
  const h = window.location.hash.replace(/^#\/?/, '').split(/[?&]/)[0];
  return (ROUTES as string[]).includes(h) ? (h as Route) : 'home';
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
