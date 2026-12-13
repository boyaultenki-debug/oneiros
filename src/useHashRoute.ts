import { useEffect, useState } from 'react';

export type Route = { view: 'flow' } | { view: 'history' } | { view: 'night'; id: string };

export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] !== 'historique') return { view: 'flow' };
  if (parts[1]) return { view: 'night', id: decodeURIComponent(parts[1]) };
  return { view: 'history' };
}

export const hrefFor = {
  flow: '#/',
  history: '#/historique',
  night: (id: string) => `#/historique/${encodeURIComponent(id)}`,
};

export function navigate(href: string) {
  window.location.hash = href;
}

/** Routage minimal par hash : le bouton retour du navigateur fonctionne, sans dépendance. */
export function useHashRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
