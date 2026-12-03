import { apiFetch } from './client';
import type { ExtubationReadiness, ExtubationReadinessData } from '../types';

export type CreateExtubationReadinessInput = { patientId: string; assessedAt?: string; data: ExtubationReadinessData };

export function listExtubationReadiness(params: { patientId?: string; patientIds?: string[] }) {
  const qs = new URLSearchParams();
  if (params.patientId) qs.set('patientId', params.patientId);
  if (params.patientIds) qs.set('patientIds', params.patientIds.join(','));
  return apiFetch<ExtubationReadiness[]>(`/api/extubation-readiness?${qs.toString()}`);
}

export function createExtubationReadiness(input: CreateExtubationReadinessInput) {
  return apiFetch<ExtubationReadiness>('/api/extubation-readiness', { method: 'POST', body: JSON.stringify(input) });
}

export function deleteExtubationReadiness(id: string) {
  return apiFetch<void>(`/api/extubation-readiness/${id}`, { method: 'DELETE' });
}
