/** Textos del circuito de interconsultas. */
import type { Interconsult, InterconsultRequestType, SupportType, UserRole } from '../types';

export const requestTypeOptions: { value: InterconsultRequestType; label: string; hint: string }[] = [
  { value: 'ktr', label: 'KTR', hint: 'Respiratoria' },
  { value: 'ktm', label: 'KTM', hint: 'Motora' },
  { value: 'ambas', label: 'Ambas', hint: 'KTR y KTM' },
];
export const requestTypeLabels: Record<InterconsultRequestType, string> = { ktr: 'KTR', ktm: 'KTM', ambas: 'KTR y KTM' };

/** Soportes que se pueden elegir al crear el paciente de sala desde un pedido. */
export const wardSupportOptions: { value: SupportType; label: string }[] = [
  { value: 'room-air', label: 'Aire ambiente' },
  { value: 'conventional-oxygen', label: 'O₂ convencional' },
  { value: 'niv', label: 'VMNI' },
  { value: 'hfnc', label: 'CAFO' },
  { value: 'traqueostomia', label: 'Traqueostomía' },
];

export const roleLabels: Record<UserRole, string> = { kinesiologo: 'Kinesiólogo', coordinador: 'Coordinador', enfermeria: 'Enfermería' };

export const isOpen = (item: Interconsult) => item.status === 'pendiente' || item.status === 'tomada';

/** "10:35" si fue hoy; "29/11 10:35" si no. */
export function whenText(iso: string, now: Date = new Date()) {
  const date = new Date(iso);
  const time = date.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
  return date.toDateString() === now.toDateString()
    ? time
    : `${date.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' })} ${time}`;
}

export function statusText(item: Interconsult, now: Date = new Date()) {
  const by = (verb: string, name?: string, at?: string) => `${verb}${name ? ` por ${name}` : ''}${at ? ` · ${whenText(at, now)}` : ''}`;
  switch (item.status) {
    case 'pendiente':
      return 'Pendiente: todavía nadie la tomó';
    case 'tomada':
      return by('Tomada', item.takenByName, item.takenAt);
    case 'atendida':
      return by('Atendida', item.closedByName, item.closedAt);
    case 'no-corresponde':
      return `${by('No corresponde: marcada', item.closedByName, item.closedAt)}. Motivo: ${item.closeReason ?? ''}`;
    case 'anulada':
      return by('Anulada', item.closedByName, item.closedAt);
  }
}
