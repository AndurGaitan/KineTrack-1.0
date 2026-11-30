/**
 * Traqueostomía: etiquetas y cálculos que usan la línea de tiempo, el estado actual y los textos del pase.
 * La decanulación en curso está en decannulation.ts; los criterios por dominio quedan solo para leer lo ya cargado.
 */
import type {
  SupportEpisode,
  TrachAspiration,
  TrachCuffStatus,
  TrachDomain,
  TrachDomainStatus,
  TrachOverview,
  TrachRecord,
  TrachSecretionAmount,
  TrachSecretionCharacter,
  TrachVentilatorySupport,
} from '../../types';

const HOUR = 60 * 60 * 1000;

export const STATUS_META: Record<TrachDomainStatus, { label: string; badge: string; dot: string; ring: string }> = {
  pendiente: { label: 'Pendiente', badge: 'bg-gray-100 text-gray-700', dot: 'bg-gray-300', ring: 'border-gray-300' },
  favorable: { label: 'Favorable', badge: 'bg-green-100 text-green-800', dot: 'bg-green-500', ring: 'border-green-500' },
  condicionado: { label: 'Condicionado', badge: 'bg-amber-100 text-amber-800', dot: 'bg-amber-500', ring: 'border-amber-500' },
  desfavorable: { label: 'Desfavorable', badge: 'bg-red-100 text-red-800', dot: 'bg-red-500', ring: 'border-red-500' },
  'no-evaluable': { label: 'No evaluable', badge: 'bg-slate-100 text-slate-600', dot: 'bg-slate-400', ring: 'border-slate-400' },
};

export const cuffStatusLabels: Record<TrachCuffStatus, string> = {
  insuflado: 'Insuflado',
  desinsuflado: 'Desinsuflado',
  'sin-balon': 'Cánula sin balón',
};

export const ventilatorySupportLabels: Record<TrachVentilatorySupport, string> = {
  'aire-ambiente': 'Aire ambiente',
  oxigeno: 'Oxígeno suplementario',
  hfnc: 'Alto flujo por TQT',
  'vmi-intermitente': 'VMI intermitente',
};

export const secretionAmountLabels: Record<TrachSecretionAmount, string> = {
  ausente: 'Sin secreciones',
  escasa: 'Escasas',
  moderada: 'Moderadas',
  abundante: 'Abundantes',
};

export const secretionCharacterLabels: Record<TrachSecretionCharacter, string> = {
  mucosa: 'mucosas',
  mucopurulenta: 'mucopurulentas',
  purulenta: 'purulentas',
  hemoptoica: 'hemoptoicas',
};

export const swallowingLabels: Record<string, string> = {
  apta: 'Apta',
  'no-apta': 'No apta',
  'con-restricciones': 'Apta con restricciones',
};

/** Nombres de los criterios cargados con la pantalla anterior (se siguen mostrando en la línea de tiempo). */
export const DOMAIN_BY_KEY: Record<TrachDomain, { label: string }> = {
  estabilidad: { label: 'Estabilidad y tiempo libre de VMI' },
  'via-aerea-superior': { label: 'Permeabilidad de vía aérea superior' },
  secreciones: { label: 'Secreciones' },
  pemax: { label: 'Fuerza tusígena (Pemáx)' },
  proteccion: { label: 'Protección de vía aérea' },
  oclusion: { label: 'Oclusión completa' },
  rescate: { label: 'Capacidad institucional de rescate' },
};

export function ago(iso: string | Date, now: Date = new Date()): string {
  const ms = now.getTime() - new Date(iso).getTime();
  const h = Math.floor(ms / HOUR);
  if (h < 1) return `hace ${Math.max(1, Math.floor(ms / 60000))} min`;
  if (h < 48) return `hace ${h} h`;
  return `hace ${Math.floor(h / 24)} días`;
}

export function formatHours(hours: number): string {
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  if (hours < 48) return `${Math.round(hours)} h`;
  const d = Math.floor(hours / 24);
  const rest = Math.round(hours - d * 24);
  return rest > 0 ? `${d} d ${rest} h` : `${d} d`;
}

export function hoursFreeOfVmi(episode: SupportEpisode | undefined, now: Date): number | undefined {
  if (!episode || episode.supportType !== 'traqueostomia') return undefined;
  return Math.max(0, (now.getTime() - new Date(episode.startAt).getTime()) / HOUR);
}

// Aspiraciones en bloques de 8 h durante las últimas 24 h.
export interface AspirationBlock {
  from: Date;
  to: Date;
  count: number;
}

/** Three consecutive 8 h blocks ending now, oldest first. */
export function aspirationBlocks(aspirations: TrachAspiration[], now: Date): AspirationBlock[] {
  const blockMs = 8 * HOUR;
  const blocks: AspirationBlock[] = [];
  const n = 24 / 8;
  for (let i = n - 1; i >= 0; i--) {
    const to = new Date(now.getTime() - i * blockMs);
    const from = new Date(to.getTime() - blockMs);
    const count = aspirations
      .filter((a) => {
        const t = new Date(a.timestamp).getTime();
        return t > from.getTime() && t <= to.getTime();
      })
      .reduce((sum, a) => sum + a.count, 0);
    blocks.push({ from, to, count });
  }
  return blocks;
}

export interface TrachContext {
  now: Date;
  /** Episodio activo de tipo traqueostomía (si lo hay). */
  episode?: SupportEpisode;
  /** Registros de estado, del más nuevo al más viejo. */
  records: TrachRecord[];
  overview: TrachOverview | null;
}
