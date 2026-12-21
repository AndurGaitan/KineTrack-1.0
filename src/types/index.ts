export type UserRole = 'kinesiologo' | 'coordinador' | 'enfermeria';
export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}
export type SupportType = 'imv' | 'niv' | 'hfnc' | 'traqueostomia' | 'conventional-oxygen' | 'room-air';
export type RiskLevel = 'low' | 'medium' | 'high';
export type ScoreType = 'hacor' | 'rox';
// Ward/admission type. Curated suggestions in the UI, but stored as free text
// so a different institution can add its own without a code change.
export type SectorType = 'uci' | 'sala' | 'uco' | 'utim' | string;
export interface Bed {
  id: string;
  sectorId: string;
  label: string;
  sortOrder: number;
  active: boolean;
}
export interface Sector {
  id: string;
  name: string;
  type: SectorType;
  active: boolean;
  beds: Bed[];
}
export type PatientStatus = 'active' | 'closed';
export type ClosureReason = 'discharge' | 'transfer-ward' | 'transfer-facility' | 'deceased';
export interface PatientClosure {
  reason: ClosureReason;
  date: string;
  notes?: string;
}
export interface SupportEpisode {
  id: string;
  supportType: SupportType;
  startAt: string;
  endAt?: string;
  reason?: string;
}
export type AirwayEventType = 'extubacion' | 'destete-vni' | 'destete-hfnc';
export type AirwayEventInput =
  | { type: 'extubacion'; classification: 'programada' | 'accidental' }
  | { type: 'destete-vni' }
  | { type: 'destete-hfnc' };
export type AirwayType = 'tot' | 'traqueostomia';
// 'aire-ambiente' y 'oxigeno' son de registros viejos; hoy se cargan 'hme-o2', 'tubo-t' y 'ventilador'.
export type SVModality = 'aire-ambiente' | 'oxigeno' | 'ventilador' | 'hme-o2' | 'tubo-t';
export type SVInterruptionReason =
  | 'trabajo-ventilatorio'
  | 'deterioro-sensorio'
  | 'hipercapnia'
  | 'taquipnea'
  | 'desaturacion'
  | 'fatiga'
  | 'secreciones'
  | 'agitacion'
  | 'inestabilidad-hemodinamica'
  | 'otro';
/// Período de ventilación espontánea de un paciente traqueostomizado en VMI.
/// `endAt` undefined = todavía en curso.
export interface SpontaneousVentilationPeriod {
  id: string;
  patientId: string;
  episodeId?: string;
  performedByUserId?: string;
  startAt: string;
  endAt?: string;
  modality: SVModality;
  tolerated?: boolean;
  interruptionReason?: SVInterruptionReason;
  notes?: string;
}
/** Vía aérea de un paciente en el momento de una prueba (para agrupar en el panel). */
export type AirwayGroup = 'traqueostomia' | 'tot' | 'sin-indicar';
export interface PveRow {
  id: string;
  patientId: string;
  timestamp: string;
  sbtType?: 'psv' | 'cpap' | 't-piece';
  sbtResult?: 'success' | 'failure';
  airway: AirwayGroup;
}
/** Filas livianas del panel de coordinación; se agrupan por día/semana en el cliente. */
export interface WeaningTests {
  period: { from: string; to: string };
  pve: PveRow[];
  ventilacionEspontanea: SpontaneousVentilationPeriod[];
}
export interface AirwayEvent {
  id: string;
  patientId: string;
  episodeId: string;
  performedByUserId: string;
  type: AirwayEventType;
  classification?: 'programada' | 'accidental';
  occurredAt: string;
}
export interface HandoffNote {
  id: string;
  kind: 'general' | 'evolucion';
  patientId?: string;
  periodFrom: string;
  periodTo: string;
  text: string;
  createdAt: string;
}
export interface Patient {
  id: string;
  alias: string;
  sectorId: string;
  bedId: string;
  bedLabel?: string;
  supportType: SupportType;
  createdAt: string;
  predictedBodyWeight?: number;
  // Contexto clínico básico — todo opcional, editable desde PatientForm.
  age?: number;
  admissionDiagnosis?: string;
  antecedentes: string[];
  // Sexo + talla, cargados una sola vez — predictedBodyWeight (arriba) se
  // recalcula acá con la fórmula ARDSNet y de ahí en más cada monitorización
  // VMI lo hereda automáticamente sin volver a pedirlo.
  sex?: 'male' | 'female';
  heightCm?: number;
  // Vía aérea: un paciente en VMI con traqueostomía registra períodos de
  // ventilación espontánea. Sin indicar = undefined.
  airwayType?: AirwayType;
  tracheostomyDate?: string;
  /** Última decanulación; se borra al volver a indicar la vía aérea o reponer la cánula. */
  decannulatedAt?: string;
  status: PatientStatus;
  closure?: PatientClosure;
  episodes: SupportEpisode[];
  /** Frecuencia de visita vigente (pacientes de sala). Sin dato = pendiente de evaluar. */
  careFrequency?: { timesPerWeek: VisitsPerWeek; setAt: string; setByName?: string };
  /** Puntajes al ingreso informados por el equipo médico. Cada uno puede faltar. */
  admissionSeverity?: { apacheII?: number; sofa?: number; recordedAt: string; recordedByName?: string };
}
export type VisitsPerWeek = 2 | 3 | 5;
export interface ScoreRecord {
  id: string;
  patientId: string;
  episodeId?: string;
  type: ScoreType;
  value: number;
  inputs: Record<string, number>;
  risk: RiskLevel;
  timestamp: string;
}

// IMV (Invasive Mechanical Ventilation) Types
export type VentMode = 'VC' | 'PC' | 'PRVC' | 'PSV' | 'SIMV-VC' | 'SIMV-PC' | 'Other';
export type VentControlVariable = 'volume' | 'pressure' | 'dual';
export type AsynchronyType = 'ineffective-effort' | 'double-trigger' | 'premature-cycling' | 'delayed-cycling' | 'auto-peep';
export type AsynchronyFrequency = 'rare' | 'occasional' | 'frequent';
export type WeaningStatus = 'not-candidate' | 'candidate' | 'sbt-trial' | 'extubated';
export type MobilizationLevel = 0 | 1 | 2 | 3 | 4;
export interface VMIRecord {
  id: string;
  patientId: string;
  episodeId?: string;
  performedByUserId?: string;
  timestamp: string;

  // A) Ventilator Settings (NEW: Mode first)
  ventMode: VentMode;
  ventModeOther?: string;
  controlVariable: VentControlVariable;
  predictedBodyWeight: number;
  tidalVolumeSet: number;
  tidalVolumeExpired: number;
  // Mode-specific set parameter: controlPressure for PCV, supportPressure
  // for PSV (tidalVolumeSet plays that role for VCV). Ti is common to all 3.
  controlPressure?: number;
  supportPressure?: number;
  inspiratoryTime?: number;
  plateauPressure: number;
  peakPressure?: number; // NEW: For Mechanical Power
  peep: number;
  fio2: number;
  respiratoryRate?: number;

  // B) Synchrony
  hasAsynchrony: boolean;
  asynchronyTypes: AsynchronyType[];
  asynchronyFrequency?: AsynchronyFrequency;

  // C) Oxygenation & Acid-Base
  spo2?: number;
  pao2?: number;
  paco2?: number;
  ph?: number;
  hco3?: number; // NEW: Bicarbonate
  baseExcess?: number;

  // D) Weaning
  weaningStatus: WeaningStatus;
  sbtPerformed?: boolean;
  sbtType?: 'psv' | 'cpap' | 't-piece';
  sbtResult?: 'success' | 'failure';
  sbtFailureReason?: string;

  // E) Mobilization
  mobilizationLevel?: MobilizationLevel;
  mobilizationBarrier?: string;

  // F) Sedation / agitation — RASS, -5..+4
  rass?: number;

  // Calculated fields
  vtPerKg: number;
  drivingPressure: number;
  pfRatio?: number;
  compliance?: number;
  mechanicalPower?: number; // NEW: Mechanical Power (J/min)

  // Quality indicators
  protectiveVentilation: boolean;
  alerts: string[];
}

// NIV (Non-Invasive Ventilation) Types
export type NIVInterfaceType = 'full-face' | 'oronasal' | 'nasal' | 'helmet' | 'other';
export type SkinIntegrityStatus = 'no-lesions' | 'mild-erythema' | 'pressure-injury-1-2' | 'severe-injury';
// 'vni' es el modo vigente (PS + PEEP); 'bipap' queda solo para leer los registros viejos.
export type NIVMode = 'vni' | 'psv' | 'cpap' | 'bipap' | 'other';
/** Uso de la VNI en las últimas 24 h (reemplaza al registro de sesiones). */
export type NIVUsage = 'continuous' | 'gt16' | '12-16' | '8-12' | '4-8' | 'lt4';
export interface NIVRecord {
  id: string;
  patientId: string;
  episodeId?: string;
  performedByUserId?: string;
  timestamp: string;

  // Interface
  interfaceType: NIVInterfaceType;
  interfaceOther?: string;

  // Skin Integrity
  skinIntegrity: SkinIntegrityStatus;
  lesionLocations: string[];
  skinNotes?: string;

  // NIV Parameters (PSV/CPAP-style: Presión de Soporte, PEEP, sensibilidad
  // espiratoria — el equipo real que usa el kinesiólogo, no un BiPAP
  // domiciliario con IPAP/EPAP)
  mode: NIVMode;
  modeOther?: string;
  supportPressure: number; // PS
  peep: number;
  expiratorySensitivity: number; // %
  fio2: number;
  leak?: number;

  // HACOR Score
  heartRate?: number;
  ph?: number;
  consciousness?: number;
  pao2?: number;
  respiratoryRate: number;
  hacorScore?: number;
  hacorRisk?: RiskLevel;

  // Rest of the ABG panel (pao2/ph above are the HACOR-required pair)
  paco2?: number;
  hco3?: number;
  spo2?: number;
  baseExcess?: number;

  // Previous IMV
  previousIMVDays?: number;

  // Uso de la VNI en las últimas 24 h (seguimiento del destete de VNI)
  usage24h?: NIVUsage;

  // Valoración de la mecánica ventilatoria (opcional)
  ventilatoryMechanics?: VentilatoryMechanics;

  // Alerts
  alerts: string[];
}

// Valoración de la mecánica ventilatoria (VMNI, CAFO y oxígeno convencional): mala, regular o buena.
export type VentilatoryMechanics = 'mala' | 'regular' | 'buena';

// HFNC (High-Flow Nasal Cannula) Types
export type CannulaFit = 'well-adapted' | 'discomfort' | 'significant-leak';
export interface HFNCRecord {
  id: string;
  patientId: string;
  episodeId?: string;
  performedByUserId?: string;
  timestamp: string;

  // HFNC Parameters
  flow: number;
  fio2: number;
  temperature?: number;
  cannulaFit: CannulaFit;
  cannulaNotes?: string;

  // Humidification
  humidificationWorking: boolean;
  humidificationIssue?: string;

  // ROX Index
  spo2: number;
  respiratoryRate: number;
  roxIndex: number;
  roxRisk: RiskLevel;

  // Valoración de la mecánica ventilatoria (opcional)
  ventilatoryMechanics?: VentilatoryMechanics;

  // Alerts
  alerts: string[];
}
// Tracheostomy weaning follow-up (patients who failed extubation, were
// tracheostomized, and are now breathing spontaneously via the trach —
// support type 'traqueostomia'). Days-since-VMI is derived from the
// episode's startAt on the frontend, not stored here.
export type SwallowingTestResult = 'apta' | 'no-apta' | 'con-restricciones';
export type BlueTestResult = 'positivo' | 'negativo';
// Oxigenoterapia convencional (cánula, máscaras): dispositivo + flujo.
export interface OxygenRecord {
  id: string;
  patientId: string;
  episodeId?: string;
  performedByUserId: string;
  timestamp: string;
  type: 'oxigeno';
  device: OxygenDeviceType;
  flow: number;
  fio2?: number;
  spo2?: number;
  respiratoryRate?: number;
  notes?: string;
  // Valoración de la mecánica ventilatoria (opcional)
  ventilatoryMechanics?: VentilatoryMechanics;
  alerts: string[];
}

export interface TrachRecord {
  id: string;
  patientId: string;
  episodeId?: string;
  performedByUserId: string;
  timestamp: string;
  type: 'traqueostomia';
  // Estado (snapshot of the trach's current state — every field optional)
  cuffStatus?: TrachCuffStatus;
  ventilatorySupport?: TrachVentilatorySupport;
  secretionAmount?: TrachSecretionAmount;
  secretionCharacter?: TrachSecretionCharacter;
  glasgow?: number;
  pemax?: number;
  cuffDeflationPerformed: boolean;
  cuffDeflationTolerated?: boolean;
  cuffDeflationNotes?: string;
  // Legacy — superseded by TrachOcclusionTrial; only present on old records.
  cappedTrialPerformed?: boolean;
  cappedTrialTolerated?: boolean;
  cappedTrialNotes?: string;
  swallowingTest?: SwallowingTestResult;
  blueTest?: BlueTestResult;
  alerts: string[];
}

export type TrachCuffStatus = 'insuflado' | 'desinsuflado' | 'sin-balon';
export type TrachVentilatorySupport = 'aire-ambiente' | 'oxigeno' | 'hfnc' | 'vmi-intermitente';
export type TrachSecretionAmount = 'ausente' | 'escasa' | 'moderada' | 'abundante';
export type TrachSecretionCharacter = 'mucosa' | 'mucopurulenta' | 'purulenta' | 'hemoptoica';

// ---- Decannulation process (optional, professional-initiated) -------------
// Seven longitudinal domains. There is deliberately no score, percentage or
// "apto/no apto": every domain keeps observed data, the institutional
// reference and the professional's interpretation as separate things.
export type TrachDomain =
  | 'estabilidad'
  | 'via-aerea-superior'
  | 'secreciones'
  | 'pemax'
  | 'proteccion'
  | 'oclusion'
  | 'rescate';
export type TrachDomainStatus = 'pendiente' | 'favorable' | 'condicionado' | 'desfavorable' | 'no-evaluable';

export interface TrachDomainAssessment {
  id: string;
  processId: string;
  domain: TrachDomain;
  status: TrachDomainStatus;
  notes?: string;
  observed?: Record<string, unknown>;
  assessedAt: string;
  assessedByUserId: string;
}

export type TrachOcclusionEventType = 'desaturacion' | 'disnea' | 'secreciones' | 'retiro-tapon' | 'otro';
export type TrachOcclusionResult = 'tolerada' | 'no-tolerada' | 'interrumpida';

export interface TrachOcclusionEntry {
  id: string;
  trialId: string;
  kind: 'control' | 'evento';
  at: string;
  spo2?: number;
  respiratoryRate?: number;
  heartRate?: number;
  eventType?: TrachOcclusionEventType;
  notes?: string;
  recordedByUserId: string;
}

export interface TrachOcclusionTrial {
  id: string;
  processId: string;
  patientId: string;
  startedAt: string;
  startedByUserId: string;
  endedAt?: string;
  endedByUserId?: string;
  result?: TrachOcclusionResult;
  resultNotes?: string;
  entries: TrachOcclusionEntry[];
}

export interface TrachRescueChecklistItemState {
  checked: boolean;
  at: string;
  byUserId: string;
}

export interface TrachDecannulationProcess {
  id: string;
  patientId: string;
  episodeId?: string;
  startedAt: string;
  startedByUserId: string;
  endedAt?: string;
  endedByUserId?: string;
  outcome?: 'decanulado' | 'suspendido';
  endNotes?: string;
  rescueChecklist: Record<string, TrachRescueChecklistItemState>;
  criteria?: TrachCriteria;
  reinstatedAt?: string;
  reinstatementType?: TrachReinstatementType;
  confirmed48hAt?: string;
  assessments: TrachDomainAssessment[];
  occlusionTrials: TrachOcclusionTrial[];
}

// ---- Decanulación en pocos toques: sin clave = sin evaluar -----------------------------------------
export interface TrachCriterionEntry<T> {
  value: T;
  at: string;
  byUserId: string;
}
export interface TrachCriteria {
  pemax?: TrachCriterionEntry<number>;
  secreciones?: TrachCriterionEntry<'hasta-2' | 'mas-de-2'>;
  permeabilidad?: TrachCriterionEntry<'bien' | 'alterada'>;
  proteccion?: TrachCriterionEntry<'bien' | 'alterada'>;
  azul?: TrachCriterionEntry<'negativo' | 'positivo'>;
}
export type TrachCriterionKey = keyof TrachCriteria;
export type TrachReinstatementType = 'recanulacion' | 'intubacion';

export interface DecannulationBoardRow {
  patientId: string;
  alias: string;
  sectorName: string;
  bedLabel: string;
  state: 'sin-ocluir' | 'ocluido' | 'tolero' | 'no-tolero' | 'decanulado' | 'repuesta';
  since?: string;
  onVentilator?: boolean;
  altered: string[];
  pemax?: number;
  reason?: string;
  processId?: string;
  needsConfirm: boolean;
  confirmed: boolean;
  reinstatedAfterHours?: number;
  reinstatementType?: TrachReinstatementType;
}
export interface DecannulationBoard {
  summary: { inProcess: number; decannulated: number; reinstatedWithin48h: number; days: number };
  rows: DecannulationBoardRow[];
}

export interface TrachAspiration {
  id: string;
  patientId: string;
  episodeId?: string;
  performedByUserId: string;
  timestamp: string;
  count: number;
  secretionAmount?: 'escasa' | 'moderada' | 'abundante';
}

export interface TrachOverview {
  activeProcess: TrachDecannulationProcess | null;
  /** Procesos cerrados, del más reciente al más antiguo. */
  pastProcesses: TrachDecannulationProcess[];
  aspirations: TrachAspiration[];
}

// ---------------------------------------------------------------------------
// Etapa 1: decisiones de PVE y movilización precoz (72 h).
// ---------------------------------------------------------------------------
/** Aptitud para extubar (protocolo de liberación de la VMI, sección 5.3). Sin puntaje ni decisión automática. */
export interface ExtubationReadinessData {
  neurologico: 'estable' | 'deterioro';
  tos: 'vigorosa' | 'moderada' | 'debil' | 'ausente';
  aspiraciones: 'mas-3h' | '2-3h' | '1-2h' | '1h-o-menos';
  proteccion: 'si' | 'no';
  viaAerea: 'sin-riesgo' | 'con-riesgo';
  fuga?: 'favorable' | 'desfavorable' | 'no-realizado';
  pemax?: number;
}

export interface ExtubationReadiness {
  id: string;
  patientId: string;
  episodeId?: string;
  evaluatedByUserId: string;
  evaluatedByName?: string;
  assessedAt: string;
  data: ExtubationReadinessData;
}

export type PveDecisionKind = 'realizada' | 'contraindicada' | 'no-realizada';
// 'cpap' ya no se ofrece (el protocolo institucional usa PSV de bajo nivel o tubo en T); queda para leer registros viejos.
export type PveSbtType = 'psv' | 'cpap' | 't-piece';

export interface PveDecision {
  id: string;
  patientId: string;
  episodeId?: string;
  performedByUserId: string;
  timestamp: string;
  decision: PveDecisionKind;
  reason?: string;
  sbtType?: PveSbtType;
  sbtResult?: 'success' | 'failure';
  failureReason?: string;
  durationMinutes?: number;
  notes?: string;
  /** PImáx en cmH₂O, sin signo (solo PVE realizada). */
  pimax?: number;
}

export interface MobilizationStart {
  id: string;
  patientId: string;
  episodeId: string;
  performedByUserId: string;
  startedAt: string;
  notes?: string;
}

export interface MobilizationContraindication {
  id: string;
  patientId: string;
  episodeId?: string;
  performedByUserId: string;
  reason: string;
  startAt: string;
  endAt?: string;
  notes?: string;
}

export type AppStage = 1 | 2;

export interface AppState {
  user: User | null;
  stage: AppStage;
  /** Indicadores de calidad v2 (fase 1, modo sombra): flag del servidor, apagada por defecto. */
  qualityIndicatorsV2?: boolean;
  /** Evaluación de la deglución: flag del servidor, apagada por defecto. */
  swallowingAssessment?: boolean;
  pveDecisions: PveDecision[];
  extubationReadiness: ExtubationReadiness[];
  mobilizationStarts: MobilizationStart[];
  mobilizationContraindications: MobilizationContraindication[];
  sectors: Sector[];
  patients: Patient[];
  scores: ScoreRecord[];
  vmiRecords: VMIRecord[];
  nivRecords: NIVRecord[];
  hfncRecords: HFNCRecord[];
  trachRecords: TrachRecord[];
  oxygenRecords: OxygenRecord[];
  prestaciones: Prestacion[];
  spontaneousVentilation: SpontaneousVentilationPeriod[];
}

// ---------------------------------------------------------------------------
// Coordinator module: team productivity, quality indicators, scheduling.
// ---------------------------------------------------------------------------

export type PrestacionType = 'kinesioterapia-respiratoria' | 'kinesioterapia-motora' | 'evaluacion' | 'progresion';
// Dispositivo de entrega de O2 — solo aplica a prestaciones de kinesioterapia
// respiratoria en pacientes con soporte 'conventional-oxygen'.
// 'filtro-hme-o2' y 'tubo-t' son para pacientes traqueostomizados que ya no están en VMI.
export type OxygenDeviceType = 'canula-nasal-simple' | 'mascara-simple' | 'mascara-venturi' | 'mascara-no-reinhalacion' | 'filtro-hme-o2' | 'tubo-t';
export interface Prestacion {
  id: string;
  patientId: string;
  performedByUserId: string;
  type: PrestacionType;
  timestamp: string;
  durationMinutes?: number;
  notes?: string;
  oxygenDevice?: OxygenDeviceType;
  oxygenLiters?: number;
  // Only meaningful for type: 'kinesioterapia-motora' — same 0-4 scale as
  // VMIRecord.mobilizationLevel. Backs QI-05 (movilización precoz).
  mobilizationLevel?: MobilizationLevel;
  // Solo para kinesioterapia respiratoria (KTR). `aspirated` undefined = no
  // indicado; cantidad/calidad de secreciones usan los mismos valores que el
  // seguimiento de traqueostomía.
  aspirated?: boolean;
  secretionAmount?: TrachSecretionAmount;
  secretionCharacter?: TrachSecretionCharacter;
  techniques?: KtrTechnique[];
  // Solo KTR: toma de muestra respiratoria hecha en la sesión (una por sesión; undefined = no se tomó).
  respiratorySample?: RespiratorySample;
  // Solo para kinesioterapia motora (KTM): tipo de kinesioterapia realizada.
  ktmTypes?: KtmType[];
}

export type KtmType =
  | 'cuidados-posturales'
  | 'pasiva'
  | 'activo-asistida'
  | 'activa'
  | 'resistida'
  | 'sedestacion'
  | 'bipedestacion'
  | 'marcha';

export type KtrTechnique =
  | 'higiene-bronquial'
  | 'ejercicios-respiratorios'
  | 'tos-asistida'
  | 'drenaje-postural'
  | 'vibracion-percusion'
  | 'nebulizacion';

/** Toma de muestra respiratoria: esputo, aspirado traqueal o minibal (mini-BAL). */
export type RespiratorySample = 'esputo' | 'aspirado' | 'minibal';

export type MrcStatus = 'evaluable' | 'no-evaluable' | 'parcial' | 'desconocido';
export interface MrcScores {
  shoulderAbductionRight?: number;
  shoulderAbductionLeft?: number;
  elbowFlexionRight?: number;
  elbowFlexionLeft?: number;
  wristExtensionRight?: number;
  wristExtensionLeft?: number;
  hipFlexionRight?: number;
  hipFlexionLeft?: number;
  kneeExtensionRight?: number;
  kneeExtensionLeft?: number;
  ankleDorsiflexionRight?: number;
  ankleDorsiflexionLeft?: number;
}
export interface MrcAssessment {
  id: string;
  patientId: string;
  episodeId?: string;
  evaluatedByUserId: string;
  assessedAt: string;
  status: MrcStatus;
  scores: MrcScores;
  totalScore?: number;
  daucicConfirmed?: boolean;
  notes?: string;
}

/** Componente de la escala de Glasgow: puntaje o NT (no evaluable). */
export type GcsValue = number | 'NT';
export type GcsFactor =
  | 'sedacion'
  | 'bloqueo-neuromuscular'
  | 'tubo-orotraqueal'
  | 'traqueostomia'
  | 'limitacion-fisica'
  | 'lenguaje-audicion'
  | 'otro';
export interface GcsAssessment {
  id: string;
  patientId: string;
  episodeId?: string;
  evaluatedByUserId: string;
  evaluatedByName?: string;
  assessedAt: string;
  eye: GcsValue;
  verbal: GcsValue;
  motor: GcsValue;
  eyeNtReason?: string;
  verbalNtReason?: string;
  motorNtReason?: string;
  /** Solo cuando los tres componentes son evaluables. */
  totalScore?: number;
  interferingFactors: GcsFactor[];
  notes?: string;
}

export interface Protocol {
  id: string;
  name: string;
  isPriority: boolean;
  approved: boolean;
  version?: string;
  effectiveFrom?: string;
  validUntil?: string;
  available: boolean;
  archived: boolean;
  replaced: boolean;
  notes?: string;
  vigente: boolean;
}

export interface ShiftTemplateSlot {
  id?: string;
  area: string;
  count: number;
}
export interface ShiftTemplate {
  id: string;
  name: string;
  daysOfWeek: number[]; // ISO weekday: 1=Lun .. 7=Dom
  startTime: string;
  endTime: string;
  active: boolean;
  slots: ShiftTemplateSlot[];
}
export interface ShiftAssignment {
  id: string;
  shiftTemplateId: string;
  date: string; // YYYY-MM-DD
  area: string;
  slotIndex: number;
  userId?: string;
  userName?: string;
}

export interface QIResultBase {
  calculable: boolean;
  percentage: number | null;
}
export interface DashboardSummary {
  period: { from: string; to: string };
  productivity: {
    total: { kinesioterapiaRespiratoria: number; kinesioterapiaMotora: number; evaluaciones: number; progresiones: number };
    byUser: Array<{
      userId: string;
      userName: string;
      kinesioterapiaRespiratoria: number;
      kinesioterapiaMotora: number;
      evaluaciones: number;
      progresiones: number;
    }>;
  };
  achievements: {
    extubacionExitosa: { total: number; exitosas: number; fallidas: number; pendientes: number };
    desteteVniExitoso: { total: number; exitosas: number; fallidas: number; pendientes: number };
    desteteHfncExitoso: { total: number; exitosas: number; fallidas: number; pendientes: number };
    sbt: {
      total: number;
      sinModoRegistrado: number;
      byType: Record<'psv' | 'cpap' | 't-piece', { total: number; exitosas: number; fallidas: number }>;
    };
  };
  qualityIndicators: {
    qi01PveDiasElegibles: QIResultBase & { eligibleDays: number; eligibleDaysWithPve: number };
    qi02Reintubacion48h: QIResultBase & {
      extubacionesProgramadas: number;
      reintubadas48h: number;
      exitosas: number;
      pendientes: number;
    };
    qi03Dauci: QIResultBase & { patientsVmiMasDe7Dias: number; daucicConfirmada: number };
    qi04ProtocolosVigentes: QIResultBase & { protocolosPriorizados: number; protocolosVigentes: number };
    qi05MovilizacionPrecoz: QIResultBase & {
      episodiosElegibles: number;
      episodiosATiempo: number;
      episodiosSinMovilizacion: number;
    };
  };
}

/** Vista ejecutiva: demanda asistencial y tránsito de los pacientes críticos en un período. */
export interface ExecBySector {
  total: number;
  uci: number;
  sala: number;
  otro: number;
}
export interface ExecRatio {
  num: number;
  den: number;
  calculable: boolean;
  percentage: number | null;
}
export interface ExecutiveView {
  periodo: { desde: string; hasta: string; dias: number };
  pacientes: { unicos: ExecBySector; pacientesDia: ExecBySector };
  soportes: { filas: Array<{ support: string; pacientesDia: ExecBySector; pacientes: number }>; diasConMasDeUnSoporte: number };
  episodios: {
    vigentes: Array<{ support: string; n: number }>;
    iniciados: Array<{ support: string; n: number }>;
    totalVigentes: number;
    totalIniciados: number;
  };
  transiciones: { lista: Array<{ from: string; to: string; n: number }>; total: number; sinSoporteAnterior: number };
  egresos: Array<{ reason: string; n: number }>;
  prestaciones: {
    total: number;
    ktr: { total: number; desdeMonitorizacion: number; desdePrestacion: number };
    ktm: { total: number };
    otrasNoIncluidas: number;
    porSector: Record<'uci' | 'sala' | 'otro', { ktr: number; ktm: number }>;
  };
  trayectoriaVmi: {
    episodios: number;
    pacientes: number;
    pve: {
      conPveRealizada: ExecRatio;
      soloContraindicada: number;
      sinDecisionRegistrada: number;
      realizadas: number;
      exitosas: number;
      fallidas: number;
      sinResultado: number;
    };
    extubacion: { conExtubacionRegistrada: ExecRatio; programadas: number; accidentales: number; sinClasificar: number };
    sinExtubacionRegistrada: { continuanEnVmi: number; finalizaron: number; soporteSiguiente: Array<{ support: string; n: number }> };
    soportePosterior: Array<{ support: string; n: number }>;
    resultado48h: {
      programadas: number;
      reintubadas: number;
      sinReintubacion: number;
      pendientes: number;
      fallecidas: number;
      derivadas: number;
      reintubacion: ExecRatio;
    };
  };
  movilizacion: {
    calculable: boolean;
    percentage: number | null;
    episodiosVmi: number;
    elegibles: number;
    aTiempo: number;
    tardia: number;
    sinMovilizacion: number;
    ventanaNoCumplida: number;
  };
  cobertura: {
    seguimiento: { total: ExecRatio; uci: ExecRatio; sala: ExecRatio; otro: ExecRatio };
    pveDiariaEnVmi: ExecRatio;
    pesoIdealEnVmi: ExecRatio;
    vtPorKgCalculado: ExecRatio;
    porDia: Array<{ day: string; activos: number; conRegistro: number }>;
  };
}

/** Comparación éxito / fracaso de la extubación (reintubación dentro de las 48 h). */
export type CohortGroup = 'exito' | 'fracaso' | 'fallecido' | 'sin-seguimiento' | 'pendiente';
export interface CohortRow {
  group: CohortGroup;
  age: number | null;
  sex: 'male' | 'female' | null;
  apacheII: number | null;
  sofa: number | null;
  vmiDays: number;
  failedSbtBefore: number;
  hoursToReintubation: number | null;
  closureReason: ClosureReason | null;
}
export interface ExtubationCohort {
  rows: CohortRow[];
  ventilatedPatients: number;
  withoutRecordedExtubation: number;
  onlyAccidental: number;
}

/** Pedido de interconsulta kinésica para un paciente de sala. */
export type InterconsultRequestType = 'ktr' | 'ktm' | 'ambas';
export type InterconsultStatus = 'pendiente' | 'tomada' | 'atendida' | 'no-corresponde' | 'anulada';
export interface Interconsult {
  id: string;
  patientName: string;
  sectorId: string;
  sectorName: string;
  bedId: string;
  bedLabel: string;
  requestType: InterconsultRequestType;
  note?: string;
  status: InterconsultStatus;
  createdAt: string;
  createdByName: string;
  createdByMe: boolean;
  takenAt?: string;
  takenByName?: string;
  takenByMe: boolean;
  closedAt?: string;
  closedByName?: string;
  closeReason?: string;
  patientId?: string;
}
export interface InterconsultRoomSector {
  id: string;
  name: string;
  beds: { id: string; label: string }[];
}
export interface WardTeamMember {
  id: string;
  name: string;
  selected: boolean;
}

/** Informe mensual de la unidad (solo coordinación). */
export type ReportIndicatorKey =
  | 'unplannedExtubation'
  | 'reintubation48h'
  | 'pve'
  | 'earlyMobilization'
  | 'protectiveVt'
  | 'protectivePplat'
  | 'protectiveComplete'
  | 'weaningProlonged';
/** `value` null: no hubo denominador ese mes. `low`/`high`: intervalo de confianza del 95 %. */
export interface ReportRatio {
  value: number | null;
  num: number;
  den: number;
  low: number | null;
  high: number | null;
}
export type WeaningGroup = 'corto' | 'dificil' | 'prolongado' | 'pendiente' | 'sin-seguimiento';
export type WeaningCounts = Record<WeaningGroup, { total: number; deaths: number }> & { unrecorded: number };
export interface ReportMonth {
  month: string;
  vmiDays: number;
  intubationDays: number;
  accidental: number;
  indicators: Record<ReportIndicatorKey, ReportRatio>;
  protective: {
    controlled: number;
    otherModes: number;
    allWithinLimits: ReportRatio;
    /** Solo informativa (meseta − PEEP): mediana donde hubo meseta. */
    drivingPressure: { median: number | null; n: number };
  };
  weaning: WeaningCounts;
}
export interface ReportPlan {
  text: string;
  updatedBy: string;
  updatedAt: string;
}
export interface MonthlyReport {
  month: string;
  /** Mes en curso: los datos llegan hasta ahora. */
  partial: boolean;
  /** Los últimos meses, del más viejo al elegido. */
  months: ReportMonth[];
  ventilatedPatients: number;
  withoutAttempt: number;
  missingPredictedWeight: { id: string; alias: string; sector: string; bed: string; active: boolean }[];
  goals: Partial<Record<ReportIndicatorKey, number>>;
  plan: ReportPlan | null;
  previousPlan: ReportPlan | null;
}

/** Evaluación clínica de la deglución: los ítems con los que se evalúa hoy en la unidad. */
export type SwallowingItemKey = 'deglucion' | 'praxias' | 'nauseoso' | 'tusigeno' | 'disparo' | 'fonacion' | 'vozHumeda' | 'clearance';
/** Valor de cada ítem; 'ne' = no evaluable. Un ítem ausente es "no evaluado". */
export type SwallowingItems = Partial<Record<SwallowingItemKey, string>>;
export type SwallowingPraxiaRegion = 'mandibula' | 'cara' | 'labios-mejillas' | 'lengua' | 'velo';
export type SwallowingDeferralCause = 'alerta' | 'inestabilidad' | 'esfuerzo-respiratorio' | 'postura' | 'saliva';
export type SwallowingToleranceKey = 'semisolidos' | 'liquidos';
export type SwallowingToleranceResult = 'tolera' | 'tolera-con-signos' | 'no-tolera' | 'no-realizada';
export type SwallowingToleranceSign = 'tos' | 'voz-humeda' | 'desaturacion' | 'residuo' | 'otro';
export type SwallowingOutcome = 'completa' | 'incompleta' | 'diferida';
export type SwallowingStatus = 'borrador' | 'finalizada';

export interface SwallowingTolerance {
  result: SwallowingToleranceResult;
  signs?: SwallowingToleranceSign[];
}

export interface SwallowingData {
  conditions?: 'suficientes' | 'insuficientes';
  deferralCauses?: SwallowingDeferralCause[];
  items?: SwallowingItems;
  praxiasRegions?: SwallowingPraxiaRegion[];
  tolerance?: Partial<Record<SwallowingToleranceKey, SwallowingTolerance>>;
}

export interface SwallowingAssessment {
  id: string;
  patientId: string;
  episodeId?: string;
  evaluatedByUserId: string;
  evaluatedByName?: string;
  assessedAt: string;
  protocolVersion: string;
  status: SwallowingStatus;
  outcome?: SwallowingOutcome;
  data: SwallowingData;
  evolutionText?: string;
  createdAt: string;
  updatedAt: string;
  finalizedAt?: string;
}

/** Control del manguito (neumotaponamiento). Sin `pressure`: control del balón testigo sin medición. */
export interface CuffCheck {
  id: string;
  patientId: string;
  performedByUserId: string;
  performedByName?: string;
  checkedAt: string;
  pressure?: number;
  adjustedPressure?: number;
}
