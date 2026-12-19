import { ReactNode } from 'react';

/**
 * Semana de Navidad: del 21 al 27 de diciembre (hora local del dispositivo). El 28 vuelve solo al login normal.
 * En desarrollo, `?navidad=1` lo fuerza para poder verlo fuera de fecha.
 */
export function isChristmasWeek(now: Date = new Date()): boolean {
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).get('navidad') === '1') return true;
  return now.getMonth() === 11 && now.getDate() >= 21 && now.getDate() <= 27;
}

/** Logo de KineTrack con un gorro de Papá Noel dibujado encima (no modifica el archivo del logo). */
export function ChristmasLogo({ children }: { children: ReactNode }) {
  return (
    <div className="relative mx-auto mb-1 w-fit">
      {children}
      <svg
        aria-hidden="true"
        viewBox="0 0 100 90"
        className="absolute pointer-events-none"
        style={{ left: '12.6%', top: '3%', width: '15.5%', transform: 'rotate(-14deg)', transformOrigin: '50% 90%', filter: 'drop-shadow(0 1px 1px rgba(0,0,0,.25))' }}
      >
        <path d="M8 74 C14 30 42 8 78 20 C70 34 74 54 92 74 Z" fill="#dc2626" />
        <path d="M8 74 C14 30 42 8 78 20 C66 26 40 36 24 74 Z" fill="#ef4444" opacity=".55" />
        <rect x="2" y="68" width="96" height="20" rx="10" fill="#fff" />
        <circle cx="80" cy="18" r="10" fill="#fff" />
      </svg>
    </div>
  );
}
