import type { ExtubationReadiness, ExtubationReadinessData, Patient, PveDecision } from '../types';
import { hasTrachCannula } from './airway';

/** `warn` = desfavorable según el protocolo; `info` = el protocolo no lo clasifica. */
export type ReadinessTone = 'ok' | 'warn' | 'info';

export interface ReadinessOption {
  value: string;
  label: string;
  tone: ReadinessTone;
  /** En la evolución narrativa. */
  text: string;
  /** En el pase compacto y en las listas. */
  short: string;
}

type ReadinessKey = 'neurologico' | 'tos' | 'aspiraciones' | 'proteccion' | 'viaAerea' | 'fuga';

export const readinessItems: { key: ReadinessKey; label: string; options: ReadinessOption[] }[] = [
  {
    key: 'neurologico',
    label: 'Estado neurológico',
    options: [
      { value: 'estable', label: 'Estable', tone: 'ok', text: 'estado neurológico estable', short: 'neuro estable' },
      { value: 'deterioro', label: 'Con deterioro', tone: 'warn', text: 'deterioro neurológico', short: 'neuro con deterioro' },
    ],
  },
  {
    key: 'tos',
    label: 'Tos',
    options: [
      { value: 'vigorosa', label: 'Vigorosa', tone: 'ok', text: 'tos vigorosa', short: 'tos vigorosa' },
      { value: 'moderada', label: 'Moderada', tone: 'ok', text: 'tos moderada', short: 'tos moderada' },
      { value: 'debil', label: 'Débil', tone: 'warn', text: 'tos débil', short: 'tos débil' },
      { value: 'ausente', label: 'Ausente', tone: 'warn', text: 'tos ausente', short: 'tos ausente' },
    ],
  },
  {
    key: 'aspiraciones',
    label: 'Aspiraciones cada',
    options: [
      { value: 'mas-3h', label: '> 3 h', tone: 'ok', text: 'aspiraciones cada más de 3 horas', short: 'aspiración c/ >3 h' },
      { value: '2-3h', label: '2–3 h', tone: 'ok', text: 'aspiraciones cada 2 a 3 horas', short: 'aspiración c/ 2–3 h' },
      { value: '1-2h', label: '1–2 h', tone: 'info', text: 'aspiraciones cada 1 a 2 horas', short: 'aspiración c/ 1–2 h' },
      { value: '1h-o-menos', label: '≤ 1 h', tone: 'warn', text: 'aspiraciones cada 1 hora o menos', short: 'aspiración c/ ≤1 h' },
    ],
  },
  {
    key: 'proteccion',
    label: 'Deglute y maneja secreciones',
    options: [
      { value: 'si', label: 'Sí', tone: 'ok', text: 'deglute y maneja las secreciones', short: 'maneja secreciones' },
      { value: 'no', label: 'No', tone: 'warn', text: 'no logra deglutir ni manejar las secreciones', short: 'no maneja secreciones' },
    ],
  },
  {
    key: 'viaAerea',
    label: 'Vía aérea superior',
    options: [
      { value: 'sin-riesgo', label: 'Sin riesgo', tone: 'ok', text: 'vía aérea superior sin riesgo aumentado', short: 'VAS sin riesgo' },
      { value: 'con-riesgo', label: 'Con riesgo', tone: 'info', text: 'riesgo aumentado de vía aérea superior', short: 'VAS con riesgo' },
    ],
  },
  {
    key: 'fuga',
    label: 'Test de fuga',
    options: [
      { value: 'favorable', label: 'Favorable', tone: 'ok', text: 'test de fuga favorable', short: 'fuga favorable' },
      { value: 'desfavorable', label: 'Desfavorable', tone: 'warn', text: 'test de fuga desfavorable', short: 'fuga desfavorable' },
      { value: 'no-realizado', label: 'No realizado', tone: 'info', text: 'test de fuga no realizado', short: 'fuga no realizada' },
    ],
  },
];

function chosen(data: Partial<ExtubationReadinessData>): ReadinessOption[] {
  return readinessItems
    .map((item) => item.options.find((o) => o.value === data[item.key]))
    .filter((o): o is ReadinessOption => !!o);
}

export function unfavorable(data: Partial<ExtubationReadinessData>): string[] {
  return chosen(data)
    .filter((o) => o.tone === 'warn')
    .map((o) => o.short);
}

/** Qué falta para guardar, en palabras. */
export function readinessMissing(data: Partial<ExtubationReadinessData>): string[] {
  return readinessItems
    .filter((item) => (item.key === 'fuga' ? data.viaAerea === 'con-riesgo' : true) && !data[item.key])
    .map((item) => (item.key === 'proteccion' ? 'deglución' : item.label.toLowerCase().replace(' cada', '')));
}

export function readinessShortParts(data: ExtubationReadinessData): string[] {
  return [...chosen(data).map((o) => o.short), ...(data.pemax ? [`PEmáx ${data.pemax}`] : [])];
}

export function readinessSentence(data: ExtubationReadinessData): string {
  const parts = [...chosen(data).map((o) => o.text), ...(data.pemax ? [`PEmáx de ${data.pemax} cmH₂O`] : [])];
  return `Aptitud para extubar: ${parts.join(', ')}.`;
}

/** Solo con tubo orotraqueal en VMI: con traqueostomía el circuito es el de decanulación. */
export function readinessApplies(patient: Patient): boolean {
  return patient.status === 'active' && patient.supportType === 'imv' && !hasTrachCannula(patient);
}

const DAY = 24 * 60 * 60 * 1000;

/** La última decisión de PVE del episodio, si fue una prueba exitosa de las últimas 24 h. */
export function recentSuccessfulPve(decisions: PveDecision[], episodeId: string | undefined, now: Date = new Date()): PveDecision | undefined {
  const last = decisions
    .filter((d) => !!episodeId && d.episodeId === episodeId)
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())[0];
  if (!last || last.decision !== 'realizada' || last.sbtResult !== 'success') return undefined;
  return now.getTime() - new Date(last.timestamp).getTime() <= DAY ? last : undefined;
}

export function recentReadiness(rows: ExtubationReadiness[], episodeId: string | undefined, now: Date = new Date()): ExtubationReadiness | undefined {
  return rows
    .filter((r) => !!episodeId && r.episodeId === episodeId && now.getTime() - new Date(r.assessedAt).getTime() <= DAY)
    .sort((a, b) => new Date(b.assessedAt).getTime() - new Date(a.assessedAt).getTime())[0];
}

export const readinessDate = (iso: string) =>
  new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
