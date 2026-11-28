import type { Patient } from '../types';

/** Pasó por VMI en algún momento del caso: la población a completar para comparar resultados. */
export const wasVentilated = (patient: Patient) => patient.episodes.some((e) => e.supportType === 'imv');

export const hasBothScores = (patient: Patient) =>
  patient.admissionSeverity?.apacheII !== undefined && patient.admissionSeverity?.sofa !== undefined;
