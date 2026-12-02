import { apiFetch } from './client';
import type { SwallowingAssessment, SwallowingData, SwallowingRecovered } from '../types';

export interface SwallowingInput {
  assessedAt?: string;
  data: SwallowingData;
  recovered?: SwallowingRecovered[];
  extubationEventId?: string;
  evolutionText?: string;
  /** true = finalizar; sin esto se guarda como borrador. */
  finalize?: boolean;
}

export function createSwallowingAssessment(patientId: string, input: SwallowingInput) {
  return apiFetch<SwallowingAssessment>('/api/swallowing-assessments', { method: 'POST', body: JSON.stringify({ patientId, ...input }) });
}

/** Solo borradores: una evaluación finalizada no se modifica. */
export function updateSwallowingAssessment(id: string, input: SwallowingInput) {
  return apiFetch<SwallowingAssessment>(`/api/swallowing-assessments/${id}`, { method: 'PUT', body: JSON.stringify(input) });
}

export function deleteSwallowingDraft(id: string) {
  return apiFetch<void>(`/api/swallowing-assessments/${id}`, { method: 'DELETE' });
}

export function getSwallowingAssessment(id: string) {
  return apiFetch<SwallowingAssessment>(`/api/swallowing-assessments/${id}`);
}

/** Del más nuevo al más viejo; incluye los borradores. */
export function listSwallowingAssessments(patientId: string) {
  return apiFetch<SwallowingAssessment[]>(`/api/swallowing-assessments?patientId=${encodeURIComponent(patientId)}`);
}
