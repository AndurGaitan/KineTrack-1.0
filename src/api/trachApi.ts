import { apiFetch } from './client';
import type {
  TrachAspiration,
  TrachCriteria,
  TrachCriterionKey,
  TrachReinstatementType,
  TrachDecannulationProcess,
  TrachOcclusionResult,
  TrachOverview,
} from '../types';

export function getTrachOverview(patientIds: string[]) {
  const qs = new URLSearchParams({ patientIds: patientIds.join(',') });
  return apiFetch<Record<string, TrachOverview>>(`/api/trach/overview?${qs.toString()}`);
}

export function logAspiration(input: {
  patientId: string;
  episodeId?: string;
  count?: number;
  secretionAmount?: 'escasa' | 'moderada' | 'abundante';
  timestamp?: string;
}) {
  return apiFetch<TrachAspiration>('/api/trach/aspirations', { method: 'POST', body: JSON.stringify(input) });
}

export function deleteAspiration(id: string) {
  return apiFetch<void>(`/api/trach/aspirations/${id}`, { method: 'DELETE' });
}

export function endProcess(processId: string, end: { outcome: 'decanulado' | 'suspendido'; notes?: string }) {
  return apiFetch<TrachDecannulationProcess>(`/api/trach/processes/${processId}`, {
    method: 'PATCH',
    body: JSON.stringify({ end }),
  });
}

export function endOcclusionTrial(trialId: string, input: { result: TrachOcclusionResult; notes?: string }) {
  return apiFetch<TrachDecannulationProcess>(`/api/trach/occlusion-trials/${trialId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

// ---- Decanulación en pocos toques: el proceso se abre solo -----------------------------------------
const send = <T>(method: string, path: string, body?: unknown) =>
  apiFetch<T>(`/api/trach${path}`, { method, body: body ? JSON.stringify(body) : undefined });

export const setCriterion = <K extends TrachCriterionKey>(patientId: string, key: K, value: NonNullable<TrachCriteria[K]>['value'] | null) =>
  send<TrachDecannulationProcess>('PUT', `/patients/${patientId}/criteria`, { key, value });
export const startPatientOcclusion = (patientId: string) => send<TrachDecannulationProcess>('POST', `/patients/${patientId}/occlusion`, {});
export const correctOcclusionStart = (trialId: string, startedAt: string) =>
  send<TrachDecannulationProcess>('PATCH', `/occlusion-trials/${trialId}/start`, { startedAt });
export const addReinstatement = (processId: string, type: TrachReinstatementType) =>
  send<TrachDecannulationProcess>('POST', `/processes/${processId}/reinstatement`, { type });
export const confirm48h = (processId: string) => send<TrachDecannulationProcess>('POST', `/processes/${processId}/confirm-48h`);
export const undoLastStep = (patientId: string) => send<void>('POST', `/patients/${patientId}/undo`);

