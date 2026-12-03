/**
 * Evaluación de la deglución: ítems, opciones, evolución generada y resumen.
 *
 * Los ítems y su orden son los de la práctica actual de la unidad. Reglas que se respetan (protocolo SR v0.1,
 * propuesta no aprobada): sin puntajes ni diagnósticos automáticos, nada se precarga como normal (el atajo
 * "Todo conservado" es una acción explícita), "no evaluado" (sin registrar) es distinto de "no evaluable",
 * y nunca se autoriza la vía oral.
 */
import type {
  Patient,
  SwallowingAssessment,
  SwallowingData,
  SwallowingDeferralCause,
  SwallowingItemKey,
  SwallowingOutcome,
  SwallowingPraxiaRegion,
  SwallowingToleranceKey,
  SwallowingToleranceResult,
  SwallowingToleranceSign,
} from '../types';

export type Tone = 'ok' | 'warn' | 'na';
export interface ItemOption {
  value: string;
  label: string;
  tone: Tone;
}
export interface ItemDef {
  key: SwallowingItemKey;
  label: string;
  /** Aclaración fija, solo si hace falta. */
  note?: string;
  /** La primera opción es la "conservada" (la que marca "Todo conservado"). */
  options: ItemOption[];
}

const ne: ItemOption = { value: 'ne', label: 'No evaluable', tone: 'na' };
const o = (value: string, label: string, tone: Tone = 'warn'): ItemOption => ({ value, label, tone });

export const itemDefs: ItemDef[] = [
  { key: 'deglucion', label: 'Deglución', options: [o('conservada', 'Conservada', 'ok'), o('alterada', 'Alterada'), ne] },
  { key: 'praxias', label: 'Praxias orales y faciales', options: [o('conservadas', 'Conservadas', 'ok'), o('alteradas', 'Alteradas'), o('ne', 'No evaluables', 'na')] },
  {
    key: 'nauseoso',
    label: 'Reflejo nauseoso',
    note: 'No determina la seguridad de la deglución por sí solo.',
    options: [o('presente', 'Presente', 'ok'), o('disminuido', 'Disminuido'), o('ausente', 'Ausente'), ne],
  },
  { key: 'tusigeno', label: 'Reflejo tusígeno provocado', options: [o('presente', 'Presente', 'ok'), o('ausente', 'Ausente'), ne] },
  { key: 'disparo', label: 'Disparo deglutorio', options: [o('presente', 'Presente', 'ok'), o('retrasado', 'Retrasado'), o('ausente', 'Ausente'), ne] },
  {
    key: 'fonacion',
    label: 'Fonación',
    options: [o('conservada', 'Conservada', 'ok'), o('soplada', 'Soplada'), o('ronca', 'Ronca'), o('debil', 'Débil'), o('afonia', 'Afonía'), ne],
  },
  { key: 'vozHumeda', label: 'Voz húmeda', options: [o('ausente', 'Ausente', 'ok'), o('presente', 'Presente'), ne] },
  { key: 'clearance', label: 'Clearance', options: [o('eficaz', 'Eficaz', 'ok'), o('parcial', 'Parcial'), o('ineficaz', 'Ineficaz'), ne] },
];

export const praxiaRegionLabels: Record<SwallowingPraxiaRegion, string> = {
  mandibula: 'Mandíbula',
  cara: 'Cara',
  'labios-mejillas': 'Labios y mejillas',
  lengua: 'Lengua',
  velo: 'Velo',
};
export const deferralLabels: Record<SwallowingDeferralCause, string> = {
  alerta: 'Alerta',
  inestabilidad: 'Inestabilidad',
  'esfuerzo-respiratorio': 'Esfuerzo respiratorio',
  postura: 'Postura',
  saliva: 'Saliva',
};
export const toleranceDefs: { key: SwallowingToleranceKey; label: string }[] = [
  { key: 'semisolidos', label: 'Semisólidos' },
  { key: 'liquidos', label: 'Líquidos' },
];
export const toleranceResults: { value: SwallowingToleranceResult; label: string; tone: Tone }[] = [
  { value: 'tolera', label: 'Tolera', tone: 'ok' },
  { value: 'tolera-con-signos', label: 'Tolera con signos', tone: 'warn' },
  { value: 'no-tolera', label: 'No tolera', tone: 'warn' },
  { value: 'no-realizada', label: 'No realizada', tone: 'na' },
];
/** Resultados en los que se pueden marcar los signos observados. */
export const signResults: SwallowingToleranceResult[] = ['tolera-con-signos', 'no-tolera'];
export const signLabels: Record<SwallowingToleranceSign, string> = {
  tos: 'Tos',
  'voz-humeda': 'Voz húmeda',
  desaturacion: 'Desaturación',
  residuo: 'Residuo oral',
  otro: 'Otro',
};

export const outcomeLabels: Record<SwallowingOutcome, string> = {
  completa: 'Registro completo',
  incompleta: 'Registro incompleto',
  diferida: 'Diferida',
};

/**
 * La tolerancia con alimentos no se ofrece con tubo orotraqueal (el protocolo SR v0.1 no da alimentos) ni con
 * traqueostomía (el circuito específico todavía no está definido). Igual que el backend.
 */
export function toleranceHidden(patient: Pick<Patient, 'airwayType' | 'supportType' | 'decannulatedAt'>): boolean {
  const trach = !patient.decannulatedAt && (patient.airwayType === 'traqueostomia' || patient.supportType === 'traqueostomia');
  const tube = patient.airwayType === 'tot' || (patient.supportType === 'imv' && patient.airwayType !== 'traqueostomia');
  return trach || tube;
}

// ---------------------------------------------------------------- estado del registro

const toneOf = (def: ItemDef, value: string): Tone => def.options.find((x) => x.value === value)?.tone ?? 'warn';

/** Mantener igual que `deriveOutcome` del backend (services/swallowing.ts). Es organizativo, no una conclusión clínica. */
export function swallowingOutcome(data: SwallowingData): SwallowingOutcome {
  const recorded = itemDefs.filter((d) => !!data.items?.[d.key]).length;
  const tolerances = toleranceDefs.filter((t) => !!data.tolerance?.[t.key]).length;
  if (data.conditions === 'insuficientes' && recorded === 0 && tolerances === 0) return 'diferida';
  return recorded === itemDefs.length ? 'completa' : 'incompleta';
}

/** Para guardar hace falta decidir las condiciones y, si se difiere, la causa. Igual que el backend. */
export function finalizeProblem(data: SwallowingData): string | undefined {
  if (!data.conditions) return 'Indicá si podés evaluar o si diferís';
  if (data.conditions === 'insuficientes' && !data.deferralCauses?.length) return 'Indicá la causa por la que diferís';
  return undefined;
}

/** Hallazgos = ítems alterados y tolerancias con signos. "No evaluable" y "no realizada" no son hallazgos. */
export function findingsCount(data: SwallowingData): number {
  const items = itemDefs.filter((d) => {
    const v = data.items?.[d.key];
    return !!v && toneOf(d, v) === 'warn';
  }).length;
  const tolerance = toleranceDefs.filter((t) => signResults.includes(data.tolerance?.[t.key]?.result as SwallowingToleranceResult)).length;
  return items + tolerance;
}

/** Una línea para la ficha y el historial. */
export function evaluationSummary(a: SwallowingAssessment): string {
  if (a.outcome === 'diferida') return 'Diferida';
  const n = findingsCount(a.data);
  return n === 0 ? 'Sin hallazgos' : n === 1 ? '1 hallazgo' : `${n} hallazgos`;
}

// ---------------------------------------------------------------- evolución generada

const list = (xs: string[]) => xs.join(', ');
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Texto de evolución determinista a partir de lo registrado: corto, solo describe. No concluye, no puntúa
 * y no autoriza la vía oral. El profesional puede editarlo antes de guardar.
 */
export function swallowingEvolution(data: SwallowingData): string {
  const out: string[] = ['Evaluación de la deglución.'];
  if (!data.conditions) return out.join(' ');
  if (data.conditions === 'insuficientes') {
    const causes = (data.deferralCauses ?? []).map((c) => deferralLabels[c].toLowerCase());
    out.push(`Se difiere${causes.length ? `: ${list(causes)}` : ''}.`);
    out.push('No autoriza la vía oral.');
    return out.join(' ');
  }
  out.push('Condiciones adecuadas.');

  const altered: string[] = [];
  let conserved = 0;
  const notEvaluated: string[] = [];
  for (const def of itemDefs) {
    const value = data.items?.[def.key];
    if (!value) {
      notEvaluated.push(def.label.toLowerCase());
      continue;
    }
    const tone = toneOf(def, value);
    if (tone === 'ok') {
      conserved++;
      continue;
    }
    let text = `${def.label.toLowerCase()} ${def.options.find((x) => x.value === value)?.label.toLowerCase()}`;
    if (def.key === 'praxias' && data.praxiasRegions?.length) text += ` (${list(data.praxiasRegions.map((r) => praxiaRegionLabels[r].toLowerCase()))})`;
    altered.push(text);
  }
  if (altered.length === 0 && conserved === itemDefs.length) out.push('Sin alimentos: sin hallazgos.');
  else if (altered.length > 0) out.push(`Sin alimentos: ${list(altered)}${conserved > 0 ? '; resto conservado' : ''}.`);
  else if (conserved > 0) out.push(`Sin alimentos: ${conserved} ítems conservados.`);

  let tolerated = false;
  for (const def of toleranceDefs) {
    const t = data.tolerance?.[def.key];
    if (!t) continue;
    tolerated = true;
    const signs = t.signs?.length ? ` (${list(t.signs.map((s) => signLabels[s].toLowerCase()))})` : '';
    if (t.result === 'tolera') out.push(`${def.label}: tolera, sin signos observados.`);
    else if (t.result === 'tolera-con-signos') out.push(`${def.label}: tolera con signos${signs}.`);
    else if (t.result === 'no-tolera') out.push(`${def.label}: no tolera${signs}.`);
    else out.push(`${def.label}: no realizados.`);
  }
  if (notEvaluated.length) out.push(`Sin evaluar: ${notEvaluated.length <= 3 ? list(notEvaluated) : `${notEvaluated.length} ítems`}.`);
  if (tolerated) out.push('La ausencia de signos no excluye aspiración silente.');
  out.push('No autoriza la vía oral.');
  return out.map((s, i) => (i === 0 ? s : cap(s))).join(' ');
}
