import { useEffect } from 'react';

// Sperrt das Scrollen der Seite im Hintergrund, solange ein Pop-up offen ist.
export function useScrollLock(active = true) {
  useEffect(() => {
    if (!active) return undefined;
    const body = document.body;
    const prevOverflow = body.style.overflow;
    const prevPad = body.style.paddingRight;
    const bar = window.innerWidth - document.documentElement.clientWidth;
    body.style.overflow = 'hidden';
    if (bar > 0) body.style.paddingRight = bar + 'px'; // kein Springen der Seite
    return () => {
      body.style.overflow = prevOverflow;
      body.style.paddingRight = prevPad;
    };
  }, [active]);
}
