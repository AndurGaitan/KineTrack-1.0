import { apiFetch } from './client';
import type { DashboardSummary, DecannulationBoard, ExtubationCohort, WeaningTests } from '../types';

export function getDecannulationBoard() {
  return apiFetch<DecannulationBoard>('/api/dashboard/decannulation');
}

export function getDashboardSummary(from: string, to: string) {
  return apiFetch<DashboardSummary>(`/api/dashboard/summary?from=${from}&to=${to}`);
}

/** Primera extubación programada de cada paciente, sin datos que lo identifiquen. */
export function getExtubationCohort() {
  return apiFetch<ExtubationCohort>('/api/dashboard/extubation-cohort');
}

/** `from` / `to`: fechas ISO completas (inicio y fin del rango en hora local). */
export function getWeaningTests(from: string, to: string) {
  const qs = new URLSearchParams({ from, to });
  return apiFetch<WeaningTests>(`/api/dashboard/weaning-tests?${qs.toString()}`);
}
