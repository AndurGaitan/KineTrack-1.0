/**
 * Handoff data — decides WHAT goes into a pase de guardia / evolución.
 *
 * Both the per-patient "Evolución Kinésica" and the multi-patient "Pase de
 * Guardia General" use the same rule: only what was loaded inside the chosen
 * period (and, optionally, only by the current kinesiólogo). Anything not
 * loaded in the period is left out. Pure functions only (no React, no
 * fetching), so both pages share one criterion.
 */
import {
  AirwayEvent,
  ExtubationReadiness, GcsAssessment, CuffCheck,
  HFNCRecord,
  MobilizationContraindication,
  MobilizationStart,
  MrcAssessment,
  NIVRecord,
  OxygenRecord,
  Patient,
  Prestacion,
  PveDecision,
  SpontaneousVentilationPeriod,
  SupportEpisode,
  TrachOverview,
  TrachRecord,
  VMIRecord,
} from '../../types';
import {
  LatestSupportRecord,
  SpontaneousVentilationNarrativeInput,
  TrachNarrativeInput,
  fmtDate,
  pickLatestSupportRecord,
} from './clinicalNarrative';
import { describeDecannulation } from './decannulation';
import { svHoursInRange } from '../../utils/spontaneousVentilation';
import { daysSinceNivEnded } from '../../utils/nivCalculations';
import { daysSinceVmiEnded, VmiOff } from '../../utils/vmiDays';

/** Agrega el plan / pendientes del kinesiólogo al final del texto (al copiar y al guardar). */
export function appendPlan(text: string, plan: string, options?: { whatsapp?: boolean }): string {
  const trimmed = plan.trim();
  if (!trimmed) return text;
  return `${text.trimEnd()}\n\n${options?.whatsapp ? '*Plan / pendientes:*' : 'Plan / pendientes:'} ${trimmed}`;
}

export type PeriodPreset = 'manana' | 'tarde' | 'hoy' | '12h' | '24h' | 'dia' | 'custom';

/**
 * Turnos de trabajo (lunes a viernes). La ventana de cada turno incluye el rato posterior
 * en que se evoluciona: la mañana se trabaja de 8 a 12 y se evoluciona hasta ~14; la tarde
 * se trabaja de 14 a 16 y se evoluciona hasta ~19. Los bordes son anchos a propósito: la mañana
 * arranca a las 0 h y la tarde llega hasta el final del día, para que no queden afuera cargas
 * hechas antes de las 8 ni evoluciones que se terminan pasadas las 19 (el corte entre turnos
 * sigue siendo las 14). Para cambiar los horarios, solo editar acá.
 */
export const SHIFTS = {
  manana: { label: 'Turno mañana', fromHour: 0, toHour: 14, phrase: 'Durante el turno de la mañana', short: 'turno mañana' },
  tarde: { label: 'Turno tarde', fromHour: 14, toHour: 24, phrase: 'Durante el turno de la tarde', short: 'turno tarde' },
} as const;

/** Turno que corresponde por hora: antes de las 14 la mañana, desde las 14 la tarde. */
export function currentShiftPreset(now: Date = new Date()): 'manana' | 'tarde' {
  return now.getHours() < SHIFTS.tarde.fromHour ? 'manana' : 'tarde';
}

export interface HandoffPeriod {
  from: Date;
  to: Date;
  /** Encabezado de la oración de kinesioterapia ("Durante el turno", "En las últimas 12 horas"...). */
  phrase: string;
  /** Descripción corta del período (solo fechas, sin horas sueltas). */
  title: string;
}

export interface PeriodInput {
  preset: PeriodPreset;
  /** YYYY-MM-DD, para el preset "dia". */
  day?: string;
  /** Valores de `datetime-local`, para el preset "custom". */
  customFrom?: string;
  customTo?: string;
}

function startOfDay(d: Date): Date {
  const r = new Date(d);
  r.setHours(0, 0, 0, 0);
  return r;
}

function endOfDay(d: Date): Date {
  const r = new Date(d);
  r.setHours(23, 59, 59, 999);
  return r;
}

function parseLocalDay(day: string | undefined): Date | undefined {
  if (!day) return undefined;
  const [y, m, d] = day.split('-').map(Number);
  if (!y || !m || !d) return undefined;
  return new Date(y, m - 1, d);
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Resuelve las opciones del selector a un rango concreto; si son inválidas cae a "hoy". */
export function resolvePeriod(input: PeriodInput, now: Date = new Date()): HandoffPeriod {
  if (input.preset === 'manana' || input.preset === 'tarde') {
    const shift = SHIFTS[input.preset];
    const from = new Date(now);
    from.setHours(shift.fromHour, 0, 0, 0);
    const to = new Date(now);
    to.setHours(shift.toHour, 0, 0, 0);
    to.setMilliseconds(-1); // hasta las 13:59:59.999 / 23:59:59.999, para que el turno siguiente empiece limpio
    return { from, to, phrase: shift.phrase, title: `${fmtDate(now.toISOString())} · ${shift.short}` };
  }

  if (input.preset === '12h' || input.preset === '24h') {
    const hours = input.preset === '12h' ? 12 : 24;
    return {
      from: new Date(now.getTime() - hours * 60 * 60 * 1000),
      to: now,
      phrase: `En las últimas ${hours} horas`,
      title: `últimas ${hours} h - ${fmtDate(now.toISOString())}`,
    };
  }

  if (input.preset === 'dia') {
    const day = parseLocalDay(input.day);
    if (day) {
      return { from: startOfDay(day), to: endOfDay(day), phrase: `El ${fmtDate(day.toISOString())}`, title: fmtDate(day.toISOString()) };
    }
  }

  if (input.preset === 'custom' && input.customFrom && input.customTo) {
    const from = new Date(input.customFrom);
    const to = new Date(input.customTo);
    if (!Number.isNaN(from.getTime()) && !Number.isNaN(to.getTime()) && to.getTime() >= from.getTime()) {
      const a = fmtDate(from.toISOString());
      const b = fmtDate(to.toISOString());
      return sameDay(from, to)
        ? { from, to, phrase: `El ${a}`, title: a }
        : { from, to, phrase: `Entre el ${a} y el ${b}`, title: `${a} al ${b}` };
    }
  }

  return { from: startOfDay(now), to: endOfDay(now), phrase: 'Durante el turno', title: fmtDate(now.toISOString()) };
}

export interface ActivitySources {
  prestaciones: Prestacion[];
  vmi: VMIRecord[];
  niv: NIVRecord[];
  hfnc: HFNCRecord[];
  trach: TrachRecord[];
  /** Historial de soportes del paciente (para calcular los días sin VNI). */
  episodes?: SupportEpisode[];
  mrc: MrcAssessment[];
  /** Valoraciones de Glasgow del paciente (se filtran al rango). */
  gcs?: GcsAssessment[];
  /** Controles del manguito del paciente (se filtran al rango). Solo la evolución los usa. */
  cuffChecks?: CuffCheck[];
  trachOverview?: TrachOverview | null;
  airwayEvents: AirwayEvent[];
  /** Todos los períodos de ventilación espontánea del paciente (se filtran al rango). */
  svPeriods: SpontaneousVentilationPeriod[];
  /** Registros de oxigenoterapia convencional, del más nuevo al más viejo. */
  oxygen?: OxygenRecord[];
  /** Decisiones de PVE del paciente (se filtran al rango). */
  pveDecisions?: PveDecision[];
  /** Evaluaciones de aptitud para extubar del paciente (se filtran al rango). */
  extubationReadiness?: ExtubationReadiness[];
  /** Inicio de movilización activa del episodio de VMI actual, si hay. */
  mobilizationStart?: MobilizationStart;
  /** Contraindicaciones para movilizar del paciente. */
  mobilizationContraindications?: MobilizationContraindication[];
}

export interface ActivityScope {
  period: HandoffPeriod;
  userId: string;
  /** true = solo lo que cargó `userId`; false = todo el equipo. */
  mineOnly: boolean;
}

export interface PatientActivity {
  latestSupportRecord: LatestSupportRecord;
  prestaciones: Prestacion[];
  mrcAssessment?: MrcAssessment;
  /** Última valoración de Glasgow del período. */
  gcsAssessment?: GcsAssessment;
  /** Última medición del manguito del período o, si no hubo, el último control del balón. */
  cuffCheck?: CuffCheck;
  trach?: TrachNarrativeInput;
  /** Lo que pasó con la decanulación en el período, ya redactado. */
  decannulation?: string;
  /** Días sin VNI (solo si dejó la VNI hace poco y ya no está en VNI/VMI). */
  daysSinceNiv?: number;
  /** Días sin VMI y cuándo terminó (si salió de la VMI hace poco). */
  vmiOff?: VmiOff;
  airwayEvents: AirwayEvent[];
  episodeChanges: SupportEpisode[];
  /** Ventilación espontánea (traqueostomía en VMI) dentro del período. */
  spontaneousVentilation?: SpontaneousVentilationNarrativeInput;
  /** Último registro de oxigenoterapia convencional del período. */
  oxygenRecord?: OxygenRecord;
  /** Decisiones de PVE tomadas en el período, de la más vieja a la más nueva. */
  pveDecisions: PveDecision[];
  /** Última evaluación de aptitud para extubar del período. */
  extubationReadiness?: ExtubationReadiness;
  /** Movilización precoz: se informa el estado actual si hubo novedades en el período o el paciente sigue en VMI. */
  mobilization?: { start?: MobilizationStart; contraindications: MobilizationContraindication[] };
}

/**
 * Lo cargado para un paciente dentro del período, o `undefined` si no hubo
 * nada (el paciente no entra al pase). Las listas de registros deben venir de
 * la más nueva a la más vieja.
 */
export function collectPatientActivity(
  patient: Patient,
  activeEpisode: SupportEpisode | undefined,
  src: ActivitySources,
  scope: ActivityScope
): PatientActivity | undefined {
  const fromMs = scope.period.from.getTime();
  const toMs = scope.period.to.getTime();
  const inPeriod = (iso: string | undefined) => {
    if (!iso) return false;
    const t = new Date(iso).getTime();
    return t >= fromMs && t <= toMs;
  };
  const isMine = (userId: string | undefined) => !scope.mineOnly || userId === scope.userId;

  const prestaciones = src.prestaciones
    .filter((p) => inPeriod(p.timestamp) && isMine(p.performedByUserId))
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

  const mrcAssessment = src.mrc
    .filter((m) => inPeriod(m.assessedAt) && isMine(m.evaluatedByUserId))
    .sort((a, b) => new Date(b.assessedAt).getTime() - new Date(a.assessedAt).getTime())[0];

  let gcsAssessment: GcsAssessment | undefined = (src.gcs ?? [])
    .filter((g) => inPeriod(g.assessedAt) && isMine(g.evaluatedByUserId))
    .sort((a, b) => new Date(b.assessedAt).getTime() - new Date(a.assessedAt).getTime())[0];

  const cuffChecks = (src.cuffChecks ?? [])
    .filter((c) => inPeriod(c.checkedAt) && isMine(c.performedByUserId))
    .sort((a, b) => new Date(b.checkedAt).getTime() - new Date(a.checkedAt).getTime());
  // Una medición con manómetro pesa más que un control de balón posterior sin valor.
  const cuffCheck = cuffChecks.find((c) => c.pressure !== undefined) ?? cuffChecks[0];

  const recordsIn = <T extends { timestamp: string; performedByUserId?: string }>(records: T[]) =>
    records.filter((r) => inPeriod(r.timestamp) && isMine(r.performedByUserId));
  const trachInPeriod = recordsIn(src.trach);
  const vmiInPeriod = recordsIn(src.vmi);
  const nivInPeriod = recordsIn(src.niv);
  const hfncInPeriod = recordsIn(src.hfnc);
  // Se prefiere el registro del soporte actual; si en el período solo hay de un
  // soporte anterior (p. ej. se extubó durante el turno), se usa el más reciente.
  let latestSupportRecord = pickLatestSupportRecord(patient, vmiInPeriod, nivInPeriod, hfncInPeriod, trachInPeriod);
  if (!latestSupportRecord) {
    const candidates: NonNullable<LatestSupportRecord>[] = [
      ...(vmiInPeriod[0] ? [{ type: 'imv' as const, record: vmiInPeriod[0] }] : []),
      ...(nivInPeriod[0] ? [{ type: 'niv' as const, record: nivInPeriod[0] }] : []),
      ...(hfncInPeriod[0] ? [{ type: 'hfnc' as const, record: hfncInPeriod[0] }] : []),
      ...(trachInPeriod[0] ? [{ type: 'traqueostomia' as const, record: trachInPeriod[0] }] : []),
    ];
    latestSupportRecord = candidates.sort((a, b) => new Date(b.record.timestamp).getTime() - new Date(a.record.timestamp).getTime())[0];
  }

  // En traqueostomía el seguimiento tiene su propio número de Glasgow: el pase informa uno solo, el más reciente.
  let trachRecords = trachInPeriod;
  const looseGlasgow = patient.supportType === 'traqueostomia' ? trachInPeriod.find((r) => r.glasgow !== undefined) : undefined;
  if (gcsAssessment && looseGlasgow) {
    if (new Date(looseGlasgow.timestamp).getTime() > new Date(gcsAssessment.assessedAt).getTime()) gcsAssessment = undefined;
    else trachRecords = trachInPeriod.map((r) => ({ ...r, glasgow: undefined }));
  }

  let trach: TrachNarrativeInput | undefined;
  if (patient.supportType === 'traqueostomia') {
    const overview = src.trachOverview;
    const aspirations = (overview?.aspirations ?? []).filter((a) => inPeriod(a.timestamp) && isMine(a.performedByUserId));
    const process = overview?.activeProcess;
    const processActive =
      !!process &&
      ((inPeriod(process.startedAt) && isMine(process.startedByUserId)) ||
        process.assessments.some((a) => inPeriod(a.assessedAt) && isMine(a.assessedByUserId)) ||
        process.occlusionTrials.some(
          (t) => (inPeriod(t.startedAt) && isMine(t.startedByUserId)) || t.entries.some((e) => inPeriod(e.at) && isMine(e.recordedByUserId))
        ));
    if (trachInPeriod.length > 0 || aspirations.length > 0 || processActive) {
      trach = {
        records: trachRecords,
        overview: overview ? { ...overview, aspirations, activeProcess: processActive ? process! : null } : null,
        episode: activeEpisode,
        omitEmptyNotice: true,
      };
    }
  }

  const decannulation =
    patient.airwayType === 'traqueostomia' || patient.supportType === 'traqueostomia'
      ? describeDecannulation(src.trachOverview, { inPeriod, isMine })
      : undefined;

  const airwayEvents = src.airwayEvents.filter((e) => inPeriod(e.occurredAt) && isMine(e.performedByUserId));

  const oxygenRecord = recordsIn(src.oxygen ?? [])[0];
  const pveDecisions = (src.pveDecisions ?? [])
    .filter((d) => inPeriod(d.timestamp) && isMine(d.performedByUserId))
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  const extubationReadiness = (src.extubationReadiness ?? [])
    .filter((r) => inPeriod(r.assessedAt) && isMine(r.evaluatedByUserId))
    .sort((a, b) => new Date(b.assessedAt).getTime() - new Date(a.assessedAt).getTime())[0];
  const mobStart = src.mobilizationStart;
  const mobContras = src.mobilizationContraindications ?? [];
  const mobilizationNews =
    (!!mobStart && inPeriod(mobStart.startedAt) && isMine(mobStart.performedByUserId)) ||
    mobContras.some((c) => (inPeriod(c.startAt) && isMine(c.performedByUserId)) || inPeriod(c.endAt));

  // Ventilación espontánea: períodos que se solapan con el rango (los cargó esta persona o todo el equipo).
  const svInRange =
    patient.airwayType === 'traqueostomia'
      ? src.svPeriods.filter((p) => isMine(p.performedByUserId) && svHoursInRange([p], scope.period.from, scope.period.to) > 0)
      : [];
  const spontaneousVentilation =
    svInRange.length > 0 ? { periods: svInRange, hours: svHoursInRange(svInRange, scope.period.from, scope.period.to) } : undefined;

  // El primer episodio es el ingreso, no un cambio de soporte.
  const episodeChanges = [...patient.episodes]
    .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime())
    .slice(1)
    .filter((ep) => inPeriod(ep.startAt));

  const hasActivity =
    prestaciones.length > 0 ||
    !!mrcAssessment ||
    !!gcsAssessment ||
    !!cuffCheck ||
    !!latestSupportRecord ||
    !!trach ||
    !!decannulation ||
    !!oxygenRecord ||
    pveDecisions.length > 0 ||
    !!extubationReadiness ||
    mobilizationNews ||
    airwayEvents.length > 0 ||
    !!spontaneousVentilation ||
    (!scope.mineOnly && episodeChanges.length > 0);
  if (!hasActivity) return undefined;

  return {
    latestSupportRecord,
    prestaciones,
    mrcAssessment,
    gcsAssessment,
    cuffCheck,
    trach,
    decannulation,
    daysSinceNiv: daysSinceNivEnded(src.episodes ?? [], patient.supportType),
    // Con traqueostomía el dato se informa hasta 30 días (el destete es más largo); sin ella, 7 como la VMNI.
    vmiOff: daysSinceVmiEnded(src.episodes ?? [], patient.supportType, new Date(), patient.airwayType === 'traqueostomia' ? 30 : 7),
    airwayEvents,
    episodeChanges,
    spontaneousVentilation,
    oxygenRecord,
    pveDecisions,
    extubationReadiness,
    mobilization: patient.supportType === 'imv' ? { start: mobStart, contraindications: mobContras } : undefined,
  };
}
