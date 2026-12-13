import { useEffect, useRef, type ReactNode } from 'react';

let firstMount = true;

/** Gabarit plein cadre : barre haute discrète, centre, actions en bas (zone du pouce). */
export function Screen({
  top,
  children,
  actions,
  aside,
  className = '',
  align = 'center',
}: {
  top?: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
  /** Bloc entre le centre et les actions. Il rétrécit (et défile) pour ne jamais pousser les actions hors écran. */
  aside?: ReactNode;
  className?: string;
  align?: 'center' | 'start';
}) {
  return (
    <main className={`screen ${aside ? 'screen--with-aside ' : ''}${className}`}>
      <header className="screen-top">{top}</header>
      <div className={`screen-center screen-center--${align}`}>{children}</div>
      {aside && <div className="screen-aside">{aside}</div>}
      <div className="screen-actions">{actions}</div>
    </main>
  );
}

/**
 * Titre de l'écran. À chaque changement d'écran le focus clavier / lecteur d'écran
 * y est déplacé (sauf au tout premier affichage, pour ne pas surprendre).
 */
export function Heading({ children, className = 'title', focus = true }: { children: ReactNode; className?: string; focus?: boolean }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (firstMount) {
      firstMount = false;
      return;
    }
    if (focus) ref.current?.focus({ preventScroll: true });
  }, [focus]);
  return (
    <h1 ref={ref} tabIndex={-1} className={className}>
      {children}
    </h1>
  );
}

/** Durée affichée en gros, avec une version complète pour les lecteurs d'écran. */
export function BigDuration({ text, spoken, className = 'big-num' }: { text: string; spoken: string; className?: string }) {
  return (
    <p className={className}>
      <span aria-hidden="true">{text}</span>
      <span className="visually-hidden">{spoken}</span>
    </p>
  );
}

export function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
