import { apiFetch } from './client';
import type { DashboardSummary, DecannulationBoard, ExtubationCohort, MonthlyReport, ReportIndicatorKey, ReportPlan, WeaningTests } from '../types';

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

/** `month`: YYYY-MM. */
export function getMonthlyReport(month: string) {
  return apiFetch<MonthlyReport>(`/api/dashboard/monthly-report?month=${month}`);
}

/** `target` null quita la meta. */
export function saveMonthlyGoal(indicator: ReportIndicatorKey, target: number | null) {
  return apiFetch<{ indicator: ReportIndicatorKey; target: number | null }>('/api/dashboard/monthly-report/goals', {
    method: 'PUT',
    body: JSON.stringify({ indicator, target }),
  });
}

/** Texto vacío borra el plan del mes. */
export function saveMonthlyPlan(month: string, text: string) {
  return apiFetch<{ plan: ReportPlan | null }>('/api/dashboard/monthly-report/plan', {
    method: 'PUT',
    body: JSON.stringify({ month, text }),
  });
}

/** `from` / `to`: fechas ISO completas (inicio y fin del rango en hora local). */
export function getWeaningTests(from: string, to: string) {
  const qs = new URLSearchParams({ from, to });
  return apiFetch<WeaningTests>(`/api/dashboard/weaning-tests?${qs.toString()}`);
}
