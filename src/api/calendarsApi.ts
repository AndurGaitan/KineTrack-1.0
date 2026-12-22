import { apiFetch, getToken } from './client';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export const MAX_CALENDAR_BYTES = 5 * 1024 * 1024;

export interface CalendarSummary {
  id: string;
  title: string;
  mimeType: 'image/jpeg' | 'image/png' | 'application/pdf';
  size: number;
  updatedAt: string;
}

const binary = { 'Content-Type': 'application/octet-stream' };

export function listCalendars() {
  return apiFetch<CalendarSummary[]>('/api/calendars');
}

export function createCalendar(title: string, file: File) {
  return apiFetch<CalendarSummary>(`/api/calendars?title=${encodeURIComponent(title)}`, { method: 'POST', headers: binary, body: file });
}

export function replaceCalendarFile(id: string, file: File) {
  return apiFetch<CalendarSummary>(`/api/calendars/${encodeURIComponent(id)}/file`, { method: 'PUT', headers: binary, body: file });
}

export function deleteCalendar(id: string) {
  return apiFetch<void>(`/api/calendars/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

/** El archivo se pide con la sesión (no es público), así que se descarga y se muestra desde la memoria. */
export async function fetchCalendarFile(id: string): Promise<Blob> {
  const token = getToken();
  const res = await fetch(`${API_BASE_URL}/api/calendars/${encodeURIComponent(id)}/file`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error(res.status === 404 ? 'El calendario ya no está disponible' : `No se pudo abrir el calendario (${res.status})`);
  return res.blob();
}
