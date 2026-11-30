import { apiFetch } from './client';
import type { Interconsult, InterconsultRequestType, InterconsultRoomSector, WardTeamMember } from '../types';

const BASE = '/api/interconsults';
const post = <T>(path: string, body?: unknown) => apiFetch<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined });

export function listInterconsults() {
  return apiFetch<{ items: Interconsult[]; receivesAlerts: boolean }>(BASE);
}

export function listRooms() {
  return apiFetch<InterconsultRoomSector[]>(`${BASE}/rooms`);
}

export function createInterconsult(input: { bedId: string; patientName: string; requestType: InterconsultRequestType; note?: string }) {
  return post<Interconsult>(BASE, input);
}

export const takeInterconsult = (id: string) => post<Interconsult>(`${BASE}/${id}/take`);
export const releaseInterconsult = (id: string) => post<Interconsult>(`${BASE}/${id}/release`);
export const cancelInterconsult = (id: string) => post<Interconsult>(`${BASE}/${id}/cancel`);
export const attendInterconsult = (id: string, patientId?: string) => post<Interconsult>(`${BASE}/${id}/attend`, { patientId });
export const rejectInterconsult = (id: string, reason: string) => post<Interconsult>(`${BASE}/${id}/reject`, { reason });

export function getWardTeam() {
  return apiFetch<WardTeamMember[]>(`${BASE}/ward-team`);
}

export function setWardTeam(userIds: string[]) {
  return apiFetch<WardTeamMember[]>(`${BASE}/ward-team`, { method: 'PUT', body: JSON.stringify({ userIds }) });
}
