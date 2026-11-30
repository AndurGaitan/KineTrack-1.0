/**
 * Decanulación en pocos toques. El detalle (cómo se evalúa cada criterio, listas de seguridad, referencias) está en
 * el protocolo; acá solo queda en qué punto está el paciente y lo que se marcó.
 */
import type { Patient, TrachCriteria, TrachCriterionKey, TrachDecannulationProcess, TrachOcclusionTrial, TrachOverview } from '../../types';

const HOUR = 60 * 60 * 1000;
export const OCCLUSION_HOURS = 24;
export const VMI_FREE_HOURS = 48;
export const PEMAX_REFERENCE = 40;

export type DecannulationStep = 'antes' | 'ocluido' | 'tolero' | 'decanulado';

export interface DecannulationView {
  step: DecannulationStep;
  /** Proceso en curso (no existe hasta la primera carga). */
  process?: TrachDecannulationProcess;
  /** La prueba de oclusión más reciente del proceso en curso. */
  trial?: TrachOcclusionTrial;
  /** Última decanulación registrada. */
  last?: TrachDecannulationProcess;
}

export function decannulationView(patient: Pick<Patient, 'decannulatedAt'>, overview: TrachOverview | null | undefined): DecannulationView {
  const process = overview?.activeProcess ?? undefined;
  const last = overview?.pastProcesses.find((p) => p.outcome === 'decanulado');
  if (patient.decannulatedAt && last) return { step: 'decanulado', last };
  const trial = process ? [...process.occlusionTrials].sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0] : undefined;
  const step: DecannulationStep = trial && !trial.endedAt ? 'ocluido' : trial?.result === 'tolerada' ? 'tolero' : 'antes';
  return { step, process, trial, last };
}

export const hoursSince = (iso: string, now: Date) => Math.max(0, (now.getTime() - new Date(iso).getTime()) / HOUR);

/** "40 min" · "26 h" · "4 días". */
export function elapsedText(hours: number): string {
  if (hours < 1) return `${Math.max(1, Math.floor(hours * 60))} min`;
  if (hours < 72) return `${Math.floor(hours)} h`;
  return `${Math.floor(hours / 24)} días`;
}

/** Desde cuándo está sin VMI (fin del último soporte VMI); sin dato si está ventilado o no hay una VMI registrada. */
export function vmiOffSince(patient: Pick<Patient, 'supportType' | 'episodes'>): string | undefined {
  if (patient.supportType === 'imv') return undefined;
  return patient.episodes
    .filter((e) => e.supportType === 'imv' && e.endAt)
    .map((e) => e.endAt!)
    .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0];
}

/** Qué se marcó como alterado (para el encabezado de la sección). */
export function alteredCriteria(criteria: TrachCriteria | undefined): string[] {
  return [
    criteria?.secreciones?.value === 'mas-de-2' && 'secreciones',
    criteria?.permeabilidad?.value === 'alterada' && 'permeabilidad',
    criteria?.proteccion?.value === 'alterada' && 'protección',
    criteria?.azul?.value === 'positivo' && 'azul positivo',
  ].filter((x): x is string => !!x);
}

/** Resumen que se ve con la sección cerrada. */
export function headline(view: DecannulationView, patient: Pick<Patient, 'supportType' | 'episodes'>, now: Date): string {
  if (view.step === 'decanulado') {
    const last = view.last!;
    return last.reinstatedAt ? 'Se repuso la vía aérea' : `Decanulado hace ${elapsedText(hoursSince(last.endedAt!, now))}`;
  }
  if (view.step === 'ocluido') return `Ocluido hace ${elapsedText(hoursSince(view.trial!.startedAt, now))}`;
  if (view.step === 'tolero') return 'Toleró la oclusión · falta decanular';
  const since = vmiOffSince(patient);
  const base = patient.supportType === 'imv' ? 'En VMI' : since ? `${elapsedText(hoursSince(since, now))} sin VMI` : 'Sin VMI';
  const altered = alteredCriteria(view.process?.criteria);
  return altered.length > 0 ? `${base} · alterado: ${altered.join(', ')}` : base;
}

/** Aclara de cuándo es un dato que ya no es de las últimas 24 h, para no tomarlo por actual. */
export function staleLabel(at: string | undefined, now: Date): string | undefined {
  if (!at || hoursSince(at, now) < 24) return undefined;
  const date = new Date(at);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  return date.toDateString() === yesterday.toDateString() ? 'de ayer' : `del ${date.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' })}`;
}

const criterionText: { [K in TrachCriterionKey]: (value: NonNullable<TrachCriteria[K]>['value']) => string } = {
  pemax: (v) => `Pemáx ${v} cmH2O`,
  secreciones: (v) => (v === 'hasta-2' ? '2 o menos aspiraciones cada 8 h' : 'más de 2 aspiraciones cada 8 h'),
  permeabilidad: (v) => (v === 'bien' ? 'permeabilidad conservada' : 'permeabilidad alterada'),
  proteccion: (v) => (v === 'bien' ? 'protección de vía aérea conservada' : 'protección de vía aérea alterada'),
  azul: (v) => `azul de metileno ${v}`,
};

/** Lo que pasó con la decanulación dentro de un período, para el pase y la evolución. */
export function describeDecannulation(
  overview: TrachOverview | null | undefined,
  scope: { inPeriod: (iso: string | undefined) => boolean; isMine: (userId: string | undefined) => boolean },
  now: Date = new Date()
): string | undefined {
  const { inPeriod, isMine } = scope;
  const parts: string[] = [];
  const active = overview?.activeProcess;

  const marked = (Object.keys(criterionText) as TrachCriterionKey[]).flatMap((key) => {
    const entry = active?.criteria?.[key];
    if (!entry || !inPeriod(entry.at) || !isMine(entry.byUserId)) return [];
    return [(criterionText[key] as (v: unknown) => string)(entry.value)];
  });
  if (marked.length > 0) parts.push(`Evaluación para decanulación: ${marked.join(', ')}.`);

  const processes = [active, ...(overview?.pastProcesses ?? [])].filter((p): p is TrachDecannulationProcess => !!p);
  for (const process of processes) {
    for (const trial of process.occlusionTrials) {
      if (!trial.endedAt) {
        if (inPeriod(trial.startedAt) && isMine(trial.startedByUserId)) parts.push(`Oclusión de la cánula en curso hace ${elapsedText(hoursSince(trial.startedAt, now))}.`);
      } else if (trial.result && inPeriod(trial.endedAt) && isMine(trial.endedByUserId)) {
        const duration = elapsedText((new Date(trial.endedAt).getTime() - new Date(trial.startedAt).getTime()) / HOUR);
        const result = trial.result === 'tolerada' ? 'tolerada' : trial.result === 'no-tolerada' ? 'no tolerada' : 'interrumpida';
        parts.push(`Oclusión de la cánula ${result} (${duration}${trial.resultNotes ? `, ${trial.resultNotes.toLowerCase()}` : ''}).`);
      }
    }
    if (process.outcome !== 'decanulado') continue;
    if (inPeriod(process.endedAt) && isMine(process.endedByUserId)) parts.push('Se realizó la decanulación.');
    if (process.reinstatedAt && inPeriod(process.reinstatedAt)) {
      const after = elapsedText((new Date(process.reinstatedAt).getTime() - new Date(process.endedAt!).getTime()) / HOUR);
      parts.push(`Se repuso la vía aérea artificial (${process.reinstatementType === 'intubacion' ? 'intubación' : 'recanulación'}) a las ${after} de decanulado.`);
    }
  }
  return parts.length > 0 ? parts.join(' ') : undefined;
}
