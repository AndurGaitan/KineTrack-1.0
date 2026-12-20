import { apiFetch } from './client';
import type { CuffCheck } from '../types';

export type CreateCuffCheckInput = {
  patientId: string;
  checkedAt?: string;
  pressure?: number;
  adjustedPressure?: number;
};

export function createCuffCheck(input: CreateCuffCheckInput) {
  return apiFetch<CuffCheck>('/api/cuff-checks', { method: 'POST', body: JSON.stringify(input) });
}

/** Por paciente (historial) o por período, del más nuevo al más viejo. */
export function listCuffChecks(query: { patientId?: string; from?: string; to?: string }) {
  const params = new URLSearchParams(Object.entries(query).filter((e): e is [string, string] => !!e[1]));
  return apiFetch<CuffCheck[]>(`/api/cuff-checks?${params}`);
}
