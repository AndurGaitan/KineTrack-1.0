/**
 * Evaluación clínica de la deglución: opciones, ayudas, estado del registro y evolución generada.
 *
 * Fuente única: "Protocolo institucional. Evaluación clínica de la deglución en el paciente adulto crítico.
 * Versión 0.1 transversal, diciembre 2026" (propuesta, no aprobada). Esta versión llega hasta la protección
 * de la vía aérea: no incluye pruebas con bolos. Los textos de ayuda salen del protocolo; no se agregó
 * ningún criterio nuevo.
 *
 * Reglas que se respetan: sin puntajes ni diagnósticos automáticos, nada se precarga como normal, no se
 * autoriza la vía oral, y "no evaluado" (sin registrar) es distinto de "no evaluable".
 */
import type {
  AirwayEvent,
  HFNCRecord,
  NIVRecord,
  Patient,
  SupportEpisode,
  SwallowingConsult,
  SwallowingData,
  SwallowingDeferralCause,
  SwallowingFinding,
  SwallowingHeadControl,
  SwallowingMotorRegion,
  SwallowingMotorState,
  SwallowingOutcome,
  SwallowingProtection,
  SwallowingReason,
  SwallowingRecovered,
  SwallowingSensitivityRegion,
  SwallowingSensitivityState,
  SwallowingSide,
  SwallowingYesNoNe,
  VMIRecord,
} from '../types';

export const PROTOCOL_LABEL = 'Protocolo SR de deglución v0.1 (propuesta, no aprobada)';

type Option<T extends string> = { value: T; label: string };
const options = <T extends string>(labels: Record<T, string>): Option<T>[] =>
  (Object.entries(labels) as [T, string][]).map(([value, label]) => ({ value, label }));

// ---------------------------------------------------------------- opciones y rótulos

export const yesNoNe: Option<SwallowingYesNoNe>[] = [
  { value: 'si', label: 'Sí' },
  { value: 'no', label: 'No' },
  { value: 'ne', label: 'No evaluable' },
];
export const headControlOptions: Option<SwallowingHeadControl>[] = [
  { value: 'autonomo', label: 'Autónomo' },
  { value: 'asistido', label: 'Asistido' },
  { value: 'no', label: 'No' },
  { value: 'ne', label: 'No evaluable' },
];
export const reasonLabels: Record<SwallowingReason, string> = {
  indicacion: 'Indicación',
  sospecha: 'Sospecha',
  riesgo: 'Riesgo',
  seguimiento: 'Seguimiento',
};
export const reasonOptions = options(reasonLabels);
export const deferralLabels: Record<SwallowingDeferralCause, string> = {
  alerta: 'Alerta insuficiente',
  inestabilidad: 'Inestabilidad',
  'esfuerzo-respiratorio': 'Esfuerzo respiratorio relevante',
  postura: 'No puede adoptar la postura funcional',
  saliva: 'Compromiso importante del manejo de saliva',
  otra: 'Otra',
};
export const deferralOptions = options(deferralLabels);
export const sideOptions: Option<SwallowingSide>[] = [
  { value: 'derecha', label: 'Derecha' },
  { value: 'izquierda', label: 'Izquierda' },
  { value: 'bilateral', label: 'Bilateral' },
];
export const consultOptions: Option<SwallowingConsult>[] = [
  { value: 'no', label: 'No corresponde' },
  { value: 'solicitada', label: 'Solicitada' },
  { value: 'realizada', label: 'Realizada' },
];

export const motorStateLabels: Record<SwallowingMotorState, string> = { conservada: 'Conservada', alterada: 'Alterada', ne: 'No evaluable' };
export const sensitivityStateLabels: Record<SwallowingSensitivityState, string> = {
  conservada: 'Conservada',
  disminuida: 'Disminuida',
  ausente: 'Ausente',
  alterada: 'Alterada',
  ne: 'No evaluable',
};

export const motorRegions: SwallowingMotorRegion[] = ['mandibula', 'cara', 'labios-mejillas', 'lengua', 'velo'];
export const sensitivityRegions: SwallowingSensitivityRegion[] = ['facial', 'labial', 'intraoral', 'lingual'];

// ---------------------------------------------------------------- ayudas del protocolo

/** Qué se evalúa, cómo y qué observar, con las palabras del protocolo. */
export interface ItemHelp {
  title: string;
  what: string;
  how?: string;
  observe?: string;
  limits?: string;
}

export const motorHelp: Record<SwallowingMotorRegion, ItemHelp> = {
  mandibula: {
    title: 'Mandíbula · V3',
    what: 'Preparación oral y masticación.',
    how: 'Abra y cierre la boca; mueva hacia ambos lados.',
    observe: 'Amplitud, desviación, simetría.',
  },
  cara: {
    title: 'Cara · VII',
    what: 'Simetría facial y movilidad.',
    how: 'Sonría / muestre los dientes.',
    observe: 'Simetría facial y movilidad.',
  },
  'labios-mejillas': {
    title: 'Labios y mejillas · VII',
    what: 'Sellado, escape de aire, contención anterior y lateral.',
    how: 'Protruya y cierre labios; infle mejillas.',
    observe: 'Sellado, escape de aire, contención anterior y lateral.',
  },
  lengua: {
    title: 'Lengua · XII',
    what: 'Control y transporte del bolo.',
    how: 'Saque y retraiga; lateralice; eleve la punta al paladar.',
    observe: 'Amplitud, desviación y coordinación.',
  },
  velo: {
    title: 'Velo · X principalmente',
    what: 'Cierre velofaríngeo.',
    how: 'Abra la boca y diga A.',
    observe: 'Elevación y simetría.',
  },
};

export const sensitivityHelp: Record<SwallowingSensitivityRegion, ItemHelp> = {
  facial: { title: 'Facial · V', what: 'Tacto superficial en las mejillas.', how: 'Mejillas derecha e izquierda.' },
  labial: { title: 'Labial / perioral · V2 y V3', what: 'Tacto superficial en los labios.', how: 'Labios superior e inferior, con comparación bilateral.' },
  intraoral: { title: 'Intraoral · V3', what: 'Tacto superficial en la mucosa.', how: 'Mucosa yugal bilateral.' },
  lingual: { title: 'Lingual · nervio lingual, V3', what: 'Tacto superficial en la lengua.', how: 'Región anterior y bordes accesibles.' },
};

export const protectionDomains = [
  'saliva',
  'spontaneousSwallow',
  'voluntarySwallow',
  'cough',
  'clearance',
  'phonation',
  'wetVoice',
  'respiratoryTolerance',
] as const;
export type ProtectionDomain = (typeof protectionDomains)[number];

interface ProtectionItem {
  title: string;
  options: Option<string>[];
  help: ItemHelp;
  /** Cómo se dice en la evolución: "tos débil", "saliva comprometida". */
  phrase: (label: string) => string;
}
const ne: Option<string> = { value: 'ne', label: 'No evaluable' };

export const protectionItems: Record<ProtectionDomain, ProtectionItem> = {
  saliva: {
    title: 'Saliva',
    options: [{ value: 'conservado', label: 'Conservado' }, { value: 'comprometido', label: 'Comprometido' }, { value: 'severamente-comprometido', label: 'Severamente comprometido' }, ne],
    help: { title: 'Saliva', what: 'Manejo de la saliva.', how: 'Observar escape, acumulación, degluciones, aspiración oral y asistencia.' },
    phrase: (l) => `manejo de saliva ${l}`,
  },
  spontaneousSwallow: {
    title: 'Deglución espontánea',
    options: [{ value: 'observada', label: 'Observada' }, { value: 'no-observada', label: 'No observada' }, ne],
    help: { title: 'Deglución espontánea', what: 'Degluciones durante el examen.', how: 'Observar degluciones durante el examen.' },
    phrase: (l) => `deglución espontánea ${l}`,
  },
  voluntarySwallow: {
    title: 'Deglución voluntaria',
    options: [{ value: 'ejecuta', label: 'Ejecuta' }, { value: 'dificultad', label: 'Con dificultad' }, { value: 'no-ejecuta', label: 'No ejecuta' }, ne],
    help: { title: 'Deglución voluntaria', what: 'Capacidad de tragar saliva a pedido.', how: 'Solicitar tragar saliva si es apropiado.' },
    phrase: (l) => `deglución voluntaria: ${l}`,
  },
  cough: {
    title: 'Tos voluntaria',
    options: [{ value: 'vigorosa', label: 'Vigorosa' }, { value: 'moderada', label: 'Moderada' }, { value: 'debil', label: 'Débil' }, { value: 'ausente', label: 'Ausente' }, ne],
    help: {
      title: 'Tos voluntaria',
      what: 'Eliminación de material de la vía aérea.',
      how: 'Pedir inspiración profunda y tos fuerte, si tolera.',
      limits: 'Una tos voluntaria conservada no demuestra respuesta refleja adecuada. No provocar tos con irritantes de rutina.',
    },
    phrase: (l) => `tos ${l}`,
  },
  clearance: {
    title: 'Clearance',
    options: [{ value: 'eficaz', label: 'Eficaz' }, { value: 'parcial', label: 'Parcial (con asistencia)' }, { value: 'ineficaz', label: 'Ineficaz' }, ne],
    help: {
      title: 'Clearance',
      what: 'Movilización y eliminación real de secreciones.',
      how: 'Observar movilización y eliminación real de secreciones.',
      limits: 'No confundir tos intensa con clearance eficaz. Sin secreciones observables no se puede caracterizar el clearance real.',
    },
    phrase: (l) => `clearance ${l}`,
  },
  phonation: {
    title: 'Fonación',
    options: [{ value: 'conservada', label: 'Conservada' }, { value: 'soplada', label: 'Soplada' }, { value: 'ronca-aspera', label: 'Ronca / áspera' }, { value: 'debil', label: 'Débil' }, { value: 'afonia', label: 'Afonía' }, ne],
    help: { title: 'Fonación', what: 'Calidad de la voz.', how: 'Escuchar la voz espontánea; solicitar una A breve.' },
    phrase: (l) => `fonación ${l}`,
  },
  wetVoice: {
    title: 'Voz húmeda basal',
    options: [{ value: 'presente', label: 'Presente' }, { value: 'ausente', label: 'Ausente' }, ne],
    help: { title: 'Voz húmeda basal', what: 'Calidad vocal de referencia.', how: 'Identificarla antes de los bolos.' },
    phrase: (l) => `voz húmeda basal ${l}`,
  },
  respiratoryTolerance: {
    title: 'Tolerancia respiratoria',
    options: [{ value: 'sin-deterioro', label: 'Sin deterioro observado' }, { value: 'comprometida', label: 'Comprometida' }, ne],
    help: { title: 'Tolerancia respiratoria', what: 'Respuesta respiratoria durante el examen.', how: 'Patrón basal, esfuerzo, fatiga y retorno al basal tras deglutir saliva.' },
    phrase: (l) => `tolerancia respiratoria ${l}`,
  },
};

/** Límites que el protocolo fija para esta evaluación. */
export const generalLimits = [
  'La ausencia de signos no excluye aspiración silente.',
  'Esta evaluación no autoriza por sí sola la vía oral ni cambia la vía de alimentación.',
  'Una evaluación parcial no equivale a un dominio conservado.',
  'No se diagnostica apraxia ni lesión de un nervio a partir de una maniobra aislada.',
  'La sensibilidad oral no permite inferir sensibilidad laríngea.',
  'El reflejo nauseoso no es obligatorio ni criterio aislado de seguridad.',
];

export const references: { n: number; text: string }[] = [
  { n: 1, text: 'Bertschi D, et al. Post-extubation dysphagia in the ICU—a narrative review: epidemiology, mechanisms and clinical management (Update 2025). Crit Care. 2025;29:244. doi:10.1186/s13054-025-05492-7.' },
  { n: 2, text: 'ASHA. Adult Dysphagia. Practice Portal. https://www.asha.org/practice-portal/clinical-topics/adult-dysphagia/' },
  { n: 3, text: 'Speyer R, et al. White Paper by the European Society for Swallowing Disorders: Screening and Non-instrumental Assessment for Dysphagia in Adults. Dysphagia. 2022;37:333–349. doi:10.1007/s00455-021-10283-7.' },
  { n: 4, text: 'Dziewas R, et al. Diagnosis and treatment of neurogenic dysphagia – S1 guideline of the German Society of Neurology. Neurol Res Pract. 2021;3:23. doi:10.1186/s42466-021-00122-3.' },
  { n: 5, text: 'Marvin S, et al. Post-extubation Dysphagia: Does Timing of Evaluation Matter? Dysphagia. 2019. PMID:30043081.' },
  { n: 6, text: 'Cámpora H, Falduti A. Deglución de la A a la Z. 2.ª ed. Ediciones Journal; 2019. Caps. 1–3, 9–10.' },
  { n: 7, text: 'Davies AE, et al. Pharyngeal sensation and gag reflex in healthy subjects. Lancet. 1995;345:487–488. PMID:7861875.' },
  { n: 8, text: 'Brodsky MB, et al. Laryngeal Injury and Upper Airway Symptoms After Oral Endotracheal Intubation With Mechanical Ventilation During Critical Care: A Systematic Review. Crit Care Med. 2018;46:2010–2017. doi:10.1097/CCM.0000000000003368.' },
  { n: 9, text: 'Relationship Between Laryngeal Sensation, Length of Intubation, and Aspiration in Patients with Acute Respiratory Failure. 2019. PMCID:PMC6660370.' },
];

// ---------------------------------------------------------------- estado del registro

/** Cuántos de los 17 dominios (5 motores, 4 sensitivos, 8 de protección) tienen un registro, incluido "no evaluable". */
export function recordedDomains(data: SwallowingData) {
  const motor = motorRegions.filter((r) => !!data.orofacial?.motor?.[r]?.state).length;
  const sensitivity = sensitivityRegions.filter((r) => !!data.orofacial?.sensitivity?.[r]?.state).length;
  const protection = protectionDomains.filter((d) => !!data.protection?.[d]).length;
  return { motor, sensitivity, protection, recorded: motor + sensitivity + protection, total: motorRegions.length + sensitivityRegions.length + protectionDomains.length };
}

/** Mantener igual que `deriveOutcome` del backend (services/swallowing.ts). Es organizativo, no una conclusión clínica. */
export function swallowingOutcome(data: SwallowingData): SwallowingOutcome {
  if (data.closure?.interrupted) return 'interrumpida';
  const { recorded, total } = recordedDomains(data);
  if (data.preparation?.conditions === 'insuficientes' && recorded === 0) return 'diferida';
  return recorded === total ? 'completa' : 'incompleta';
}

export const outcomeLabels: Record<SwallowingOutcome, string> = {
  completa: 'Registro completo',
  incompleta: 'Registro incompleto',
  diferida: 'Diferida',
  interrumpida: 'Interrumpida',
};

/** Para finalizar hace falta decidir las condiciones y, si no alcanzan, su causa. Igual que el backend. */
export function finalizeProblem(data: SwallowingData): string | undefined {
  const prep = data.preparation;
  if (!prep?.conditions) return 'Indicá si las condiciones clínicas son suficientes para continuar';
  if (prep.conditions === 'insuficientes' && !(prep.deferralCauses?.length || prep.deferralNote?.trim())) {
    return 'Indicá la causa por la que las condiciones no son suficientes';
  }
  return undefined;
}

/** Sin nada registrado no hay borrador que guardar. */
export function hasAnyContent(data: SwallowingData): boolean {
  const walk = (value: unknown): boolean => {
    if (value === undefined || value === null || value === '') return false;
    if (Array.isArray(value)) return value.length > 0;
    if (typeof value === 'object') return Object.values(value as Record<string, unknown>).some(walk);
    return true;
  };
  return walk(data);
}

// ---------------------------------------------------------------- evolución generada

const when = (iso: string) => new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const list = (items: string[]) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`);
const sideText = (finding: SwallowingFinding<string>) => (finding.side ? ` (${finding.side}${finding.note ? `: ${finding.note}` : ''})` : finding.note ? ` (${finding.note})` : '');
const sentence = (text: string) => (/[.!?]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`);

const regionName: Record<SwallowingMotorRegion | SwallowingSensitivityRegion, string> = {
  mandibula: 'mandíbula',
  cara: 'cara',
  'labios-mejillas': 'labios y mejillas',
  lengua: 'lengua',
  velo: 'velo',
  facial: 'facial',
  labial: 'labial',
  intraoral: 'intraoral',
  lingual: 'lingual',
};

/**
 * Texto de evolución determinista a partir de lo registrado. Solo describe: no concluye, no puntúa,
 * no autoriza la vía oral. El profesional lo revisa y puede editarlo antes de guardarlo.
 */
export function swallowingEvolution(data: SwallowingData, assessedAt?: string): string {
  const out: string[] = [];
  const prep = data.preparation ?? {};
  const head = assessedAt ? ` del ${when(assessedAt)}` : '';
  out.push(`Evaluación clínica de la deglución${head}, sin pruebas con bolos.`);

  // Preparación
  if (prep.reasons?.length) out.push(sentence(`Motivo: ${list(prep.reasons.map((r) => reasonLabels[r].toLowerCase()))}${prep.reasonNote ? ` (${prep.reasonNote})` : ''}`));
  else if (prep.reasonNote) out.push(sentence(`Motivo: ${prep.reasonNote}`));
  if (prep.priorDysphagia === 'si') out.push(sentence(`Disfagia previa${prep.priorDysphagiaNote ? `: ${prep.priorDysphagiaNote}` : ''}`));
  else if (prep.priorDysphagia === 'no') out.push('Sin disfagia previa referida.');
  else if (prep.priorDysphagia === 'ne') out.push('Disfagia previa no determinable.');
  const background = [
    prep.baselineFeeding && `alimentación basal ${prep.baselineFeeding}`,
    prep.currentPlan && `plan vigente: ${prep.currentPlan}`,
    prep.symptoms && `síntomas: ${prep.symptoms}`,
    prep.neuroHistory && `antecedentes neurológicos: ${prep.neuroHistory}`,
    prep.priorStudies && `estudios previos: ${prep.priorStudies}`,
  ].filter((x): x is string => !!x);
  if (background.length) out.push(sentence(background.join('; ').replace(/^./, (c) => c.toUpperCase())));

  const state = (v: SwallowingYesNoNe | undefined) => (v === 'si' ? 'sí' : v === 'no' ? 'no' : v === 'ne' ? 'no evaluable' : undefined);
  const prepared = [
    ['alerta y comprensión de consignas', state(prep.alertComprehension)],
    ['estabilidad respiratoria', state(prep.respiratoryStable)],
    ['estabilidad hemodinámica', state(prep.hemodynamicStable)],
    ['postura incorporada y funcional', state(prep.uprightPosture)],
    ['control cefálico', prep.headControl ? ({ autonomo: 'autónomo', asistido: 'asistido', no: 'no', ne: 'no evaluable' } as const)[prep.headControl] : undefined],
    ['higiene oral', state(prep.oralHygiene)],
  ].filter((x): x is [string, string] => !!x[1]);
  if (prepared.length) out.push(sentence(`Preparación: ${prepared.map(([k, v]) => `${k} ${v}`).join('; ')}`));
  const vitals = [
    prep.rass !== undefined && `RASS ${prep.rass}`,
    prep.respiratoryRate !== undefined && `FR ${prep.respiratoryRate} rpm`,
    prep.spo2 !== undefined && `SpO₂ ${prep.spo2}%`,
    prep.supportNote && `soporte: ${prep.supportNote}`,
  ].filter((x): x is string => !!x);
  if (vitals.length) out.push(sentence(`Al evaluar: ${vitals.join(', ')}`));
  if (prep.acuteDeterioration) out.push('Se observó estridor o deterioro agudo: se requirió evaluación médica inmediata.');
  if (prep.conditions === 'suficientes') out.push('Condiciones clínicas consideradas suficientes para continuar.');
  if (prep.conditions === 'insuficientes') {
    const causes = [...(prep.deferralCauses ?? []).map((c) => lower(deferralLabels[c])), ...(prep.deferralNote ? [prep.deferralNote] : [])];
    out.push(sentence(`Condiciones clínicas insuficientes${causes.length ? ` (${causes.join('; ')})` : ''}: se difieren las pruebas con bolos`));
  }

  // Exploración orofacial y sensibilidad
  const motor = data.orofacial?.motor ?? {};
  const motorDone = motorRegions.filter((r) => motor[r]);
  if (motorDone.length) out.push(sentence(`Exploración orofacial: ${motorDone.map((r) => `${regionName[r]} ${lower(motorStateLabels[motor[r]!.state])}${sideText(motor[r]!)}`).join('; ')}`));
  if (data.orofacial?.inspection) out.push(sentence(`Inspección: ${data.orofacial.inspection}`));
  const sens = data.orofacial?.sensitivity ?? {};
  const sensDone = sensitivityRegions.filter((r) => sens[r]);
  if (sensDone.length) out.push(sentence(`Sensibilidad: ${sensDone.map((r) => `${regionName[r]} ${lower(sensitivityStateLabels[sens[r]!.state])}${sideText(sens[r]!)}`).join('; ')}`));

  // Protección de la vía aérea
  const protection: SwallowingProtection = data.protection ?? {};
  const protectionDone = protectionDomains.filter((d) => protection[d]);
  if (protectionDone.length) {
    const phrases = protectionDone.map((d) => {
      const item = protectionItems[d];
      const label = item.options.find((o) => o.value === protection[d])?.label ?? String(protection[d]);
      return item.phrase(lower(label));
    });
    out.push(sentence(`Protección de la vía aérea: ${phrases.join('; ')}`));
  }
  if (protection.note) out.push(sentence(`Observaciones: ${protection.note}`));

  // Lo que no se evaluó
  const missing = [
    ...motorRegions.filter((r) => !motor[r]).map((r) => regionName[r]),
    ...sensitivityRegions.filter((r) => !sens[r]).map((r) => `sensibilidad ${regionName[r]}`),
    ...protectionDomains.filter((d) => !protection[d]).map((d) => lower(protectionItems[d].title)),
  ];
  if (missing.length && missing.length < recordedDomains({}).total) out.push(sentence(`No evaluado: ${missing.join(', ')}`));
  else if (missing.length) out.push('No se registró exploración.');

  // Cierre
  const closure = data.closure ?? {};
  if (closure.interrupted) out.push(sentence(`Evaluación interrumpida: ${closure.interrupted.reason}`));
  if (closure.summary) out.push(sentence(closure.summary));
  if (closure.communication) out.push(sentence(`Comunicado: ${closure.communication}`));
  if (closure.consult === 'solicitada' || closure.consult === 'realizada') {
    out.push(sentence(`Interconsulta ${closure.consult}${closure.consultNote ? `: ${closure.consultNote}` : ''}`));
  }
  if (closure.reassessment) out.push(sentence(`Reevaluación: ${closure.reassessment}`));
  out.push('No se realizaron pruebas con bolos. La ausencia de signos no excluye aspiración silente y esta evaluación no autoriza la vía oral.');
  return out.join(' ');
}

// ---------------------------------------------------------------- datos de KineTrack

const supportNames: Record<Patient['supportType'], string> = {
  imv: 'VMI',
  niv: 'VNI',
  hfnc: 'Alto flujo (CAFO)',
  traqueostomia: 'Traqueostomía',
  'conventional-oxygen': 'Oxígeno convencional',
  'room-air': 'Aire ambiente',
};

interface RecoveredSources {
  vmi: VMIRecord[];
  niv: NIVRecord[];
  hfnc: HFNCRecord[];
  episodes: SupportEpisode[];
  airwayEvents: AirwayEvent[];
}

/**
 * Datos que KineTrack ya tiene del paciente, con su fecha y su fuente. Solo se muestran como referencia:
 * nada de esto completa el formulario ni se da por cierto.
 */
export function buildRecovered(patient: Patient, sources: RecoveredSources): SwallowingRecovered[] {
  const out: SwallowingRecovered[] = [];
  const active = sources.episodes.find((e) => !e.endAt);
  out.push({ key: 'support', label: 'Soporte actual', value: supportNames[patient.supportType], at: active?.startAt, source: 'Ficha del paciente' });

  if (patient.airwayType) {
    out.push({
      key: 'airway',
      label: 'Vía aérea',
      value: patient.airwayType === 'traqueostomia' ? 'Traqueostomía' : 'Tubo orotraqueal',
      at: patient.airwayType === 'traqueostomia' ? patient.tracheostomyDate : undefined,
      source: 'Ficha del paciente',
    });
  }

  const imvHours = sources.episodes
    .filter((e) => e.supportType === 'imv')
    .reduce((acc, e) => acc + Math.max(0, (new Date(e.endAt ?? Date.now()).getTime() - new Date(e.startAt).getTime()) / 36e5), 0);
  if (imvHours > 0) out.push({ key: 'imv-days', label: 'VMI previa', value: `${Math.round((imvHours / 24) * 10) / 10} días`, source: 'Episodios de soporte' });

  const extubation = [...sources.airwayEvents]
    .filter((e) => e.type === 'extubacion')
    .sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime())[0];
  if (extubation) {
    out.push({
      key: 'extubation',
      label: 'Última extubación',
      value: extubation.classification === 'accidental' ? 'Accidental' : extubation.classification === 'programada' ? 'Programada' : 'Sin clasificar',
      at: extubation.occurredAt,
      source: 'Eventos de vía aérea',
    });
  }

  // El último valor cargado de cada dato, sin importar de qué soporte venga.
  const records = [
    ...sources.vmi.map((r) => ({ at: r.timestamp, rass: r.rass, rr: r.respiratoryRate, spo2: r.spo2, source: 'Monitorización de VMI' })),
    ...sources.niv.map((r) => ({ at: r.timestamp, rass: undefined, rr: r.respiratoryRate, spo2: r.spo2, source: 'Monitorización de VNI' })),
    ...sources.hfnc.map((r) => ({ at: r.timestamp, rass: undefined, rr: r.respiratoryRate, spo2: r.spo2, source: 'Monitorización de CAFO' })),
  ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  const latest = <K extends 'rass' | 'rr' | 'spo2'>(key: K) => records.find((r) => r[key] !== undefined && r[key] !== null);
  const rass = latest('rass');
  if (rass) out.push({ key: 'rass', label: 'Último RASS', value: String(rass.rass), at: rass.at, source: rass.source });
  const rr = latest('rr');
  if (rr) out.push({ key: 'rr', label: 'Última FR', value: `${rr.rr} rpm`, at: rr.at, source: rr.source });
  const spo2 = latest('spo2');
  if (spo2) out.push({ key: 'spo2', label: 'Última SpO₂', value: `${spo2.spo2}%`, at: spo2.at, source: spo2.source });
  return out;
}
