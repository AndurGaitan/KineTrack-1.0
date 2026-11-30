/** Quién está traqueostomizado: la traqueostomía es la vía aérea; "soporte traqueostomía" queda en registros viejos. */
import type { Patient } from '../types';

/** Después de decanular se sigue mostrando el segmento durante la vigilancia y unos días más. */
export const AFTER_DECANNULATION_DAYS = 7;

/** Tiene la cánula puesta en ese momento (según la vía aérea indicada). */
export function hasTrachCannula(patient: Patient, at: Date = new Date()): boolean {
  if (patient.airwayType !== 'traqueostomia') return false;
  return !(patient.decannulatedAt && new Date(patient.decannulatedAt) <= at);
}

/** Paciente traqueostomizado hoy, incluidos los cargados con el soporte antiguo. */
export function isTrachPatient(patient: Patient): boolean {
  if (patient.decannulatedAt) return false;
  return patient.airwayType === 'traqueostomia' || patient.supportType === 'traqueostomia';
}

export function recentlyDecannulated(patient: Patient, now: Date = new Date()): boolean {
  if (!patient.decannulatedAt) return false;
  return now.getTime() - new Date(patient.decannulatedAt).getTime() <= AFTER_DECANNULATION_DAYS * 24 * 60 * 60 * 1000;
}

/** Pacientes en los que se ofrece el segmento de decanulación. */
export const showsDecannulation = (patient: Patient, now: Date = new Date()) => isTrachPatient(patient) || recentlyDecannulated(patient, now);
