import type { KtmType, KtrTechnique, OxygenDeviceType, RespiratorySample } from '../types';

/** Toma de muestra respiratoria de un KTR (una por sesión). */
export const respiratorySampleLabels: Record<RespiratorySample, string> = {
  esputo: 'Esputo',
  aspirado: 'Aspirado traqueal',
  minibal: 'Minibal',
};

export const respiratorySampleOptions: { value: RespiratorySample; label: string }[] = (
  Object.entries(respiratorySampleLabels) as [RespiratorySample, string][]
).map(([value, label]) => ({ value, label }));

export const oxygenDeviceLabels: Record<OxygenDeviceType, string> = {
  'canula-nasal-simple': 'Cánula nasal simple',
  'mascara-simple': 'Máscara simple',
  'mascara-venturi': 'Máscara Venturi',
  'mascara-no-reinhalacion': 'Máscara de no reinhalación',
  'filtro-hme-o2': 'Filtro HME con O₂',
  'tubo-t': 'Tubo en T',
};

/** El dispositivo dentro de una oración: en minúscula, salvo las siglas ("filtro HME con O₂", "tubo en T"). */
export function oxygenDeviceInline(device: OxygenDeviceType): string {
  return oxygenDeviceLabels[device].toLowerCase().replace('hme', 'HME').replace('o₂', 'O₂').replace('tubo en t', 'tubo en T');
}

export const oxygenDeviceOptions: { value: OxygenDeviceType; label: string }[] = (
  Object.entries(oxygenDeviceLabels) as [OxygenDeviceType, string][]
).map(([value, label]) => ({ value, label }));

/** Técnicas que se pueden marcar en una kinesioterapia respiratoria. */
export const ktrTechniqueLabels: Record<KtrTechnique, string> = {
  'higiene-bronquial': 'Higiene bronquial',
  'ejercicios-respiratorios': 'Ejercicios respiratorios',
  'tos-asistida': 'Tos asistida',
  'drenaje-postural': 'Drenaje postural',
  // Ya no se ofrece al cargar (queda solo para mostrar registros anteriores).
  'vibracion-percusion': 'Vibración / percusión',
  // Mismo valor interno que la antigua "Nebulización": los registros previos pasan a leerse como terapia broncodilatadora.
  nebulizacion: 'Terapia broncodilatadora',
};

/** Técnicas que se pueden elegir al cargar una KTR (sin las que se dejaron de usar). */
const ktrRetiredTechniques: KtrTechnique[] = ['vibracion-percusion'];
export const ktrTechniqueOptions: { value: KtrTechnique; label: string }[] = (
  Object.entries(ktrTechniqueLabels) as [KtrTechnique, string][]
)
  .filter(([value]) => !ktrRetiredTechniques.includes(value))
  .map(([value, label]) => ({ value, label }));

/** Tipos de kinesioterapia motora que se pueden marcar en una sesión de KTM. */
export const ktmTypeLabels: Record<KtmType, string> = {
  'cuidados-posturales': 'Cuidados posturales',
  pasiva: 'Movilización pasiva',
  'activo-asistida': 'Activa asistida',
  activa: 'Activa libre',
  resistida: 'Activa con resistencia',
  sedestacion: 'Sedestación',
  bipedestacion: 'Bipedestación',
  marcha: 'Marcha',
};

export const ktmTypeOptions: { value: KtmType; label: string }[] = (Object.entries(ktmTypeLabels) as [KtmType, string][]).map(
  ([value, label]) => ({ value, label })
);
