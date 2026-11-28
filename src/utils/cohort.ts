/** Resumen descriptivo y exportación de la comparación éxito / fracaso. */
import type { CohortGroup, CohortRow } from '../types';

const num = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');

/** Percentil con interpolación lineal (el método habitual de R y Excel). */
export function quantile(sorted: number[], q: number): number {
  const position = (sorted.length - 1) * q;
  const low = Math.floor(position);
  return sorted[low] + (sorted[Math.min(low + 1, sorted.length - 1)] - sorted[low]) * (position - low);
}

export interface Summary {
  value: string;
  /** Rango intercuartílico, aparte para que no se corte en el celular. */
  range?: string;
  /** Cuántos pacientes del grupo tienen el dato. */
  with: number;
}

/** "18" y "14-23": mediana y rango intercuartílico de quienes tienen el dato. */
export function medianSummary(values: (number | null)[]): Summary {
  const known = values.filter((v): v is number => v !== null).sort((a, b) => a - b);
  if (known.length === 0) return { value: '—', with: 0 };
  const [q1, median, q3] = [0.25, 0.5, 0.75].map((q) => quantile(known, q));
  return { value: num(median), range: `${num(q1)}-${num(q3)}`, with: known.length };
}

/** "40 % (6)": proporción entre quienes tienen el dato. */
export function percentSummary(values: (boolean | null)[]): Summary {
  const known = values.filter((v): v is boolean => v !== null);
  if (known.length === 0) return { value: '—', with: 0 };
  const yes = known.filter(Boolean).length;
  return { value: `${Math.round((yes / known.length) * 100)} % (${yes})`, with: known.length };
}

export const cohortVariables: { section: string; label: string; of: (rows: CohortRow[]) => Summary }[] = [
  { section: 'Al ingreso', label: 'Edad (años)', of: (r) => medianSummary(r.map((x) => x.age)) },
  { section: 'Al ingreso', label: 'Sexo masculino', of: (r) => percentSummary(r.map((x) => (x.sex ? x.sex === 'male' : null))) },
  { section: 'Al ingreso', label: 'APACHE II', of: (r) => medianSummary(r.map((x) => x.apacheII)) },
  { section: 'Al ingreso', label: 'SOFA', of: (r) => medianSummary(r.map((x) => x.sofa)) },
  { section: 'Antes de extubar', label: 'Días de VMI', of: (r) => medianSummary(r.map((x) => x.vmiDays)) },
  { section: 'Antes de extubar', label: 'Con alguna PVE fallida', of: (r) => percentSummary(r.map((x) => x.failedSbtBefore > 0)) },
];

const groupNames: Record<CohortGroup, string> = {
  exito: 'exito',
  fracaso: 'fracaso',
  fallecido: 'fallecido_sin_reintubar',
  'sin-seguimiento': 'sin_seguimiento',
  pendiente: 'pendiente',
};
const closureNames = { discharge: 'alta', 'transfer-ward': 'pase_a_sala', 'transfer-facility': 'traslado', deceased: 'fallecimiento' };

/** CSV para Excel en español (";" y coma decimal). Una fila por paciente, con un número correlativo en lugar del nombre. */
export function cohortCsv(rows: CohortRow[]): string {
  const cell = (v: number | string | null) => (v === null ? '' : typeof v === 'number' ? String(v).replace('.', ',') : v);
  const header = ['paciente', 'resultado_48h', 'edad', 'sexo', 'apache_ii', 'sofa', 'dias_vmi', 'pve_fallidas_previas', 'horas_hasta_reintubacion', 'cierre_del_caso'];
  const lines = rows.map((r, i) =>
    [
      i + 1,
      groupNames[r.group],
      r.age,
      r.sex === 'male' ? 'M' : r.sex === 'female' ? 'F' : null,
      r.apacheII,
      r.sofa,
      r.vmiDays,
      r.failedSbtBefore,
      r.hoursToReintubation,
      r.closureReason ? closureNames[r.closureReason] : 'activo',
    ]
      .map(cell)
      .join(';')
  );
  return [header.join(';'), ...lines].join('\r\n');
}
