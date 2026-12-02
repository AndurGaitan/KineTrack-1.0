/** Textos y reglas del informe mensual: nombres de los indicadores, metas y resumen para compartir. */
import type { MonthlyReport, ReportIndicatorKey, ReportMonth, ReportRatio, WeaningGroup } from '../types';

/** De dónde sale lo que se muestra: definición propia de la unidad, con referencia, o un corte que falta confirmar. */
export type BasisStatus = 'unidad' | 'referencia' | 'por-confirmar';

export interface Basis {
  status: BasisStatus;
  /** Qué mide y de dónde sale, sin afirmar más de lo que se pudo comprobar. */
  text: string;
  refs?: { label: string; url: string }[];
}

export const basisStatusLabels: Record<BasisStatus, string> = {
  unidad: 'Definición de la unidad',
  referencia: 'Con referencia',
  'por-confirmar': 'Corte por confirmar',
};

export interface ReportIndicator {
  key: ReportIndicatorKey;
  label: string;
  /** Si conviene que suba o que baje: define cuándo se cumple la meta. */
  better: 'higher' | 'lower';
  /** Tasa cada 100 días en vez de porcentaje. */
  per100Days?: boolean;
  detail: (ratio: ReportRatio) => string;
  basis: Basis;
}

const PANEL = 'Es el mismo cálculo que el panel de coordinación.';

/** Referencias que se pudieron leer. Las demás no se citan. */
const REF_ERS = {
  label: 'Consenso ERS/ATS/ESICM/SCCM/SRLF sobre destete, 2007',
  url: 'https://publications.ersnet.org/content/erj/29/5/1033',
};
const REF_WIND = {
  label: 'Béduneau y col., estudio WIND, AJRCCM 2017 (resumen)',
  url: 'https://academic.oup.com/ajrccm/article/195/6/772/8500061',
};
const REF_VT = {
  label: 'Metaanálisis de Vt bajo en pacientes sin SDRA, JAMA 2012',
  url: 'https://jamanetwork.com/journals/jama/fullarticle/1386591',
};
const REF_AMATO = {
  label: 'Editorial sobre la driving pressure en SDRA, NEJM 2015',
  url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4356532',
};

export const reportIndicators: Record<ReportIndicatorKey, ReportIndicator> = {
  unplannedExtubation: {
    key: 'unplannedExtubation',
    label: 'Extubaciones no programadas',
    better: 'lower',
    per100Days: true,
    detail: (r) => `${r.num} en ${number(r.den)} días de intubación`,
    basis: {
      status: 'unidad',
      text: 'Extubaciones marcadas como accidentales al cambiar el soporte, cada 100 días con tubo (el tiempo con traqueostomía no cuenta). La app no trae una meta de referencia: la define la unidad.',
    },
  },
  reintubation48h: {
    key: 'reintubation48h',
    label: 'Reintubación ≤ 48 h',
    better: 'lower',
    detail: (r) => `${r.num} de ${r.den} extubaciones programadas con seguimiento`,
    basis: {
      status: 'referencia',
      text: `Extubaciones programadas con seguimiento que volvieron a intubarse dentro de las 48 h. ${PANEL} La mayoría de los estudios usa 48 h y algunos 72 h: no hay una ventana única.`,
      refs: [REF_ERS],
    },
  },
  pve: {
    key: 'pve',
    label: 'PVE en días elegibles',
    better: 'higher',
    detail: (r) => `${r.num} de ${r.den} días-paciente elegibles`,
    basis: {
      status: 'unidad',
      text: `Días-paciente elegibles en los que se hizo la prueba de ventilación espontánea. La elegibilidad es criterio de la unidad. ${PANEL}`,
    },
  },
  earlyMobilization: {
    key: 'earlyMobilization',
    label: 'Movilización precoz (≤ 72 h)',
    better: 'higher',
    detail: (r) => `${r.num} de ${r.den} episodios de VMI con las 72 h cumplidas`,
    basis: {
      status: 'unidad',
      text: `Episodios de VMI con movilización (nivel 1 o más) dentro de las primeras 72 h. El plazo es de la unidad. ${PANEL}`,
    },
  },
  protectiveVt: {
    key: 'protectiveVt',
    label: 'Vt ≤ 8 ml/kg de peso predicho',
    better: 'higher',
    detail: (r) => `${r.num} de ${r.den} con Vt/kg`,
    basis: {
      status: 'por-confirmar',
      text: 'Volumen corriente sobre el peso predicho por sexo y talla, solo en modos controlados y donde hay Vt/kg. Un metaanálisis asocia Vt bajo con mejores resultados en pacientes sin SDRA, pero no fija el corte de 8: ese corte lo toma la unidad hasta confirmarlo con su protocolo.',
      refs: [REF_VT],
    },
  },
  protectivePplat: {
    key: 'protectivePplat',
    label: 'Meseta ≤ 30 cmH₂O',
    better: 'higher',
    detail: (r) => `${r.num} de ${r.den} con meseta medida`,
    basis: {
      status: 'por-confirmar',
      text: 'Presión meseta medida en modos controlados. El corte de 30 es de uso habitual, pero no se verificó contra una fuente puntual: confirmarlo con el protocolo de la unidad.',
    },
  },
  protectiveComplete: {
    key: 'protectiveComplete',
    label: 'Con Vt/kg y meseta cargados',
    better: 'higher',
    detail: (r) => `${r.num} de ${r.den} monitorizaciones en modos controlados`,
    basis: {
      status: 'unidad',
      text: 'Mide cuánto se registró (Vt/kg y meseta), no cuán bien se ventila. Sirve para saber cuánto pesan los otros porcentajes: si se cargan pocas mesetas, esos números describen pocas monitorizaciones.',
    },
  },
  weaningProlonged: {
    key: 'weaningProlonged',
    label: 'Destete prolongado',
    better: 'lower',
    detail: (r) => `${r.num} de ${r.den} destetes clasificados`,
    basis: {
      status: 'por-confirmar',
      text: 'Destetes prolongados sobre los clasificados (cortos, difíciles y prolongados). Es una adaptación de la clasificación WIND: el resumen del artículo habla de menos de 24 h, más de 1 día y menos de 1 semana, y 1 semana o más. Los cortes exactos, el intento con traqueostomía y el papel de la VNI posterior se están contrastando con el texto completo.',
      refs: [REF_WIND],
    },
  },
};

/** Driving pressure: se muestra como dato, sin límite ni meta. */
export const drivingPressureBasis: Basis = {
  status: 'por-confirmar',
  text: 'Meseta menos PEEP, donde hubo meseta medida; se informa la mediana. No se usa como meta ni se compara con un límite: no hay un corte validado para aplicarlo a todos los pacientes en modo controlado. Un trabajo en pacientes con SDRA la asoció con la mortalidad y un editorial la describe como generadora de hipótesis.',
  refs: [REF_AMATO],
};

/** Intervalo de confianza del 95 % ya formateado, o null si no hay datos. */
export function intervalText(indicator: ReportIndicator, ratio: ReportRatio): string | null {
  if (ratio.low === null || ratio.high === null) return null;
  const unit = indicator.per100Days ? ' por 100 días' : ' %';
  return `${number(ratio.low)}${indicator.per100Days ? '' : ' %'} a ${number(ratio.high)}${unit}`;
}

/** Con un intervalo así de ancho, un porcentaje puede moverse mucho de un mes a otro por azar. */
export const WIDE_INTERVAL = 30;
export const isWide = (indicator: ReportIndicator, ratio: ReportRatio) =>
  !indicator.per100Days && ratio.low !== null && ratio.high !== null && ratio.high - ratio.low >= WIDE_INTERVAL;

export const weaningLabels: Record<WeaningGroup, string> = {
  corto: 'Corto (hasta 1 día)',
  dificil: 'Difícil (más de 1 y hasta 7 días)',
  prolongado: 'Prolongado (más de 7 días)',
  pendiente: 'Pendiente (faltan días de seguimiento)',
  'sin-seguimiento': 'Derivado antes de poder clasificar',
};

export const number = (value: number) => value.toLocaleString('es-AR', { maximumFractionDigits: 1 });

export const formatValue = (indicator: ReportIndicator, value: number | null) =>
  value === null ? '—' : indicator.per100Days ? number(value) : `${number(value)} %`;

export const goalText = (indicator: ReportIndicator, target: number) =>
  `${indicator.better === 'higher' ? '≥' : '≤'} ${formatValue(indicator, target)}`;

/** null: sin meta o sin dato, no se juzga. */
export function goalMet(indicator: ReportIndicator, value: number | null, target: number | undefined): boolean | null {
  if (value === null || target === undefined) return null;
  return indicator.better === 'higher' ? value >= target : value <= target;
}

const monthDate = (month: string) => {
  const [year, index] = month.split('-').map(Number);
  return new Date(year, index - 1, 1);
};
export const monthName = (month: string) => monthDate(month).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });
export const shortMonth = (month: string) => monthDate(month).toLocaleDateString('es-AR', { month: 'short' }).replace('.', '');
export const thisMonth = (now = new Date()) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
export function addMonths(month: string, by: number) {
  const date = monthDate(month);
  return thisMonth(new Date(date.getFullYear(), date.getMonth() + by, 1));
}

/** Suma de los destetes de todos los meses del informe. */
export function totalWeaning(months: ReportMonth[]) {
  const sum = (group: WeaningGroup) =>
    months.reduce(
      (acc, m) => ({ total: acc.total + m.weaning[group].total, deaths: acc.deaths + m.weaning[group].deaths }),
      { total: 0, deaths: 0 }
    );
  return {
    corto: sum('corto'),
    dificil: sum('dificil'),
    prolongado: sum('prolongado'),
    pendiente: sum('pendiente'),
    'sin-seguimiento': sum('sin-seguimiento'),
    unrecorded: months.reduce((acc, m) => acc + m.weaning.unrecorded, 0),
  };
}

/** Resumen para el equipo, con formato de WhatsApp. Sin nombres de pacientes. */
export function teamSummary(report: MonthlyReport, plan: string): string {
  const month = report.months[report.months.length - 1];
  const line = (key: ReportIndicatorKey) => {
    const indicator = reportIndicators[key];
    const ratio = month.indicators[key];
    const target = report.goals[key];
    const met = goalMet(indicator, ratio.value, target);
    const goal = target === undefined ? '' : ` · meta ${goalText(indicator, target)}${met === null ? '' : met ? ' ✅' : ' ❌'}`;
    const unit = indicator.per100Days && ratio.value !== null ? ' por 100 días' : '';
    const detail = ratio.den > 0 ? ` (${indicator.detail(ratio)})` : ' (sin datos)';
    return `• ${indicator.label}: ${formatValue(indicator, ratio.value)}${unit}${detail}${goal}`;
  };
  const { corto, dificil, prolongado, pendiente } = month.weaning;
  const count = (label: string, c: { total: number; deaths: number }) =>
    `${label} ${c.total}${c.deaths ? ` (${c.deaths} fallec.)` : ''}`;
  return [
    `*Kinesiología · Informe de ${monthName(report.month)}*${report.partial ? ' (mes en curso)' : ''}`,
    `VMI: ${number(month.vmiDays)} días · ${report.ventilatedPatients} pacientes`,
    '',
    '*Ventilación mecánica*',
    ...(['unplannedExtubation', 'reintubation48h', 'pve', 'earlyMobilization'] as const).map(line),
    '',
    '*Ventilación protectora (modos controlados)*',
    ...(['protectiveVt', 'protectivePplat', 'protectiveComplete'] as const).map(line),
    ...(month.protective.drivingPressure.median === null
      ? []
      : [
          `• Driving pressure (mediana, solo informativa): ${number(month.protective.drivingPressure.median)} cmH₂O (${month.protective.drivingPressure.n} monitorizaciones)`,
        ]),
    '',
    '*Destete*',
    [count('Corto', corto), count('Difícil', dificil), count('Prolongado', prolongado), ...(pendiente.total ? [count('Pendiente', pendiente)] : [])].join(' · '),
    line('weaningProlonged'),
    ...(plan.trim() ? ['', '*Plan de acción*', plan.trim()] : []),
  ].join('\n');
}
