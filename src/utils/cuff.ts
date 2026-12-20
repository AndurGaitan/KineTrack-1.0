import type { CuffCheck, Patient } from '../types';
import { gcsAirwayAt } from './gcs';

/** Rango objetivo de presión del manguito (cmH2O). */
export const CUFF_MIN = 20;
export const CUFF_MAX = 30;

/** Hay manguito que controlar: tubo orotraqueal en VMI o traqueostomía sin decanular. */
export const cuffAppliesTo = (patient: Patient) => gcsAirwayAt(patient, new Date()) !== undefined;

export const cuffLevel = (pressure: number): 'baja' | 'en-rango' | 'alta' =>
  pressure < CUFF_MIN ? 'baja' : pressure > CUFF_MAX ? 'alta' : 'en-rango';

/** Resumen corto para el historial. */
export const cuffSummary = (c: CuffCheck) =>
  c.pressure === undefined
    ? 'Balón testigo, sin medición'
    : `${c.pressure} cmH2O${c.adjustedPressure !== undefined ? ` → ${c.adjustedPressure} cmH2O` : ''}`;

/** Cómo se corrigió la presión, según el valor final respecto del medido. */
const cuffCorrection = (pressure: number, adjusted?: number) =>
  adjusted === undefined || adjusted === pressure
    ? ''
    : `, se ${adjusted > pressure ? 'insufla' : 'desinsufla'} hasta ${adjusted} cmH2O`;

/** Frase de la evolución: informa lo hecho, sin interpretar el valor. */
export const cuffSentence = (c: CuffCheck) =>
  c.pressure === undefined
    ? 'Control de neumotaponamiento mediante balón testigo.'
    : `Control manométrico de neumotaponamiento: ${c.pressure} cmH2O${cuffCorrection(c.pressure, c.adjustedPressure)}.`;
