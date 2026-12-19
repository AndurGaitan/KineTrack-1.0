import { ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeftIcon, ChevronRightIcon, MaximizeIcon, XIcon } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import * as dashboardApi from '../../api/dashboardApi';
import type { DashboardSummary, DecannulationBoard, MonthlyReport, QIResultBase, SupportType } from '../../types';
import { basisStatusLabels, number, reportIndicators, shortMonth, thisMonth, totalWeaning, weaningLabels } from '../../utils/monthlyReport';

/**
 * Vista de reunión (coordinación): láminas a pantalla completa con datos reales y agregados, sin nombres ni
 * datos que identifiquen a un paciente. Usa los mismos cálculos que el panel y el informe mensual.
 */

type Period = 'month' | 'quarter';

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

function rangeFor(period: Period, now = new Date()) {
  const from = new Date(now.getFullYear(), period === 'month' ? now.getMonth() : now.getMonth() - 2, 1);
  return { from: isoDay(new Date(from.getTime() - from.getTimezoneOffset() * 60000)), to: isoDay(now) };
}

const SUPPORT_ROWS: { label: string; match: (type: SupportType, trach: boolean) => boolean }[] = [
  { label: 'VMI', match: (t) => t === 'imv' },
  { label: 'VMNI', match: (t) => t === 'niv' },
  { label: 'CAFO', match: (t) => t === 'hfnc' },
  { label: 'Traqueostomía', match: (t, trach) => t === 'traqueostomia' || (trach && t !== 'imv' && t !== 'niv' && t !== 'hfnc') },
  { label: 'Oxígeno o aire ambiente', match: (t, trach) => (t === 'conventional-oxygen' || t === 'room-air') && !trach },
];

function Big({ children, tone = 'blue' }: { children: ReactNode; tone?: 'blue' | 'gray' }) {
  return <div className={`text-5xl font-extrabold leading-none ${tone === 'gray' ? 'text-slate-400' : 'text-blue-700'}`}>{children}</div>;
}

function Tile({ value, label, note }: { value: ReactNode; label: string; note?: string }) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5">
      <Big>{value}</Big>
      <div className="mt-2 text-sm text-slate-600">{label}</div>
      {note && <div className="mt-1 text-xs text-slate-400">{note}</div>}
    </div>
  );
}

function Bars({ items }: { items: { label: string; value: number }[] }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="space-y-3">
      {items.map((i) => (
        <div key={i.label} className="flex items-center gap-3 text-base">
          <span className="w-44 shrink-0 text-slate-700">{i.label}</span>
          <div className="flex-1 h-6 bg-slate-100 rounded-md overflow-hidden">
            <div className="h-full bg-blue-600 rounded-md" style={{ width: `${(i.value / max) * 100}%` }} />
          </div>
          <span className="w-8 text-right font-bold text-slate-900">{i.value}</span>
        </div>
      ))}
    </div>
  );
}

function Points({ items }: { items: { title: string; text: string }[] }) {
  return (
    <ul className="divide-y divide-slate-200">
      {items.map((i) => (
        <li key={i.title} className="py-3">
          <div className="font-bold text-blue-700">{i.title}</div>
          <div className="text-slate-700">{i.text}</div>
        </li>
      ))}
    </ul>
  );
}

function Spark({ values, labels }: { values: (number | null)[]; labels: string[] }) {
  const max = Math.max(1, ...values.map((v) => v ?? 0));
  return (
    <div className="flex items-end gap-2 h-24 mt-3">
      {values.map((v, i) => (
        <div key={labels[i]} className="flex-1 flex flex-col items-center justify-end h-full">
          <div className="text-xs text-slate-500 mb-1">{v === null ? '—' : number(v)}</div>
          <div className={`w-full rounded-t ${i === values.length - 1 ? 'bg-blue-600' : 'bg-blue-300'}`} style={{ height: `${Math.max(4, ((v ?? 0) / max) * 70)}%` }} />
          <div className="text-xs text-slate-400 mt-1 first-letter:uppercase">{labels[i]}</div>
        </div>
      ))}
    </div>
  );
}

function Slide({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <section className="h-full overflow-y-auto">
      <h1 className="text-3xl font-bold text-slate-900">{title}</h1>
      <p className="text-slate-500 mt-1 mb-6">{subtitle}</p>
      {children}
    </section>
  );
}

function Status({ error, loading, onRetry }: { error: boolean; loading: boolean; onRetry: () => void }) {
  if (error) {
    return (
      <p className="text-red-600">
        No se pudieron cargar los datos.{' '}
        <button type="button" className="underline font-semibold" onClick={onRetry}>
          Reintentar
        </button>
      </p>
    );
  }
  return loading ? <p className="text-slate-500">Cargando…</p> : null;
}

function QiTile({ title, result, detail }: { title: string; result: QIResultBase; detail: string }) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5">
      <div className="text-sm font-bold text-slate-700 mb-2 min-h-[2.5rem]">{title}</div>
      {result.calculable && result.percentage !== null ? <Big>{result.percentage}%</Big> : <Big tone="gray">—</Big>}
      <div className="mt-2 text-xs text-slate-500">{result.calculable ? detail : 'Sin datos suficientes en el período'}</div>
    </div>
  );
}

export function MeetingViewPage() {
  const navigate = useNavigate();
  const { patients } = useApp();
  const [index, setIndex] = useState(0);
  const [period, setPeriod] = useState<Period>('month');
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [board, setBoard] = useState<DecannulationBoard | null>(null);
  const [report, setReport] = useState<MonthlyReport | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  const range = useMemo(() => rangeFor(period), [period]);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    setSummary(null);
    dashboardApi
      .getDashboardSummary(range.from, range.to)
      .then((s) => !cancelled && setSummary(s))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [range, retry]);

  useEffect(() => {
    let cancelled = false;
    dashboardApi.getDecannulationBoard().then((b) => !cancelled && setBoard(b)).catch(() => undefined);
    dashboardApi.getMonthlyReport(thisMonth()).then((r) => !cancelled && setReport(r)).catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [retry]);

  const active = useMemo(() => patients.filter((p) => p.status === 'active'), [patients]);
  const census = useMemo(
    () =>
      SUPPORT_ROWS.map((row) => ({
        label: row.label,
        value: active.filter((p) => row.match(p.supportType, p.airwayType === 'traqueostomia' && !p.decannulatedAt)).length,
      })),
    [active]
  );
  const withTrach = active.filter((p) => (p.airwayType === 'traqueostomia' && !p.decannulatedAt) || p.supportType === 'traqueostomia').length;

  const total = summary?.productivity.total;
  const retryAll = useCallback(() => setRetry((n) => n + 1), []);

  const slides: { key: string; node: ReactNode }[] = [
    {
      key: 'servicio',
      node: (
        <Slide title="El servicio hoy" subtitle="Pacientes en seguimiento ahora, sin datos que los identifiquen">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <Tile value={active.length} label="Pacientes en seguimiento" />
            <Tile value={census[0].value} label="En ventilación mecánica invasiva" />
            <Tile value={withTrach} label="Con traqueostomía" />
            <Tile value={board ? board.summary.inProcess : '—'} label="En proceso de decanulación" />
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <div className="font-bold text-slate-900 mb-4">Por tipo de soporte</div>
              <Bars items={census} />
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <div className="font-bold text-slate-900 mb-1">Continuidad del cuidado</div>
              <Points
                items={[
                  { title: 'Pase de guardia', text: 'Se arma desde los registros, en un toque.' },
                  { title: 'Evolución', text: 'Texto listo a partir de lo cargado.' },
                  { title: 'Interconsultas de piso', text: 'Las pide enfermería y las atiende kinesiología.' },
                ]}
              />
            </div>
          </div>
        </Slide>
      ),
    },
    {
      key: 'actividad',
      node: (
        <Slide title="Actividad del equipo" subtitle={`Prestaciones registradas ${period === 'month' ? 'en el mes en curso' : 'en los últimos 3 meses'}`}>
          <Status error={failed} loading={!summary} onRetry={retryAll} />
          {total && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <Tile value={number(total.kinesioterapiaRespiratoria)} label="Kinesioterapia respiratoria" />
                <Tile value={number(total.kinesioterapiaMotora)} label="Kinesioterapia motora" />
                <Tile value={number(total.evaluaciones)} label="Evaluaciones" />
                <Tile value={number(total.progresiones)} label="Progresiones del plan" />
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <div className="font-bold text-slate-900">Total del período</div>
                  <div className="mt-3">
                    <Big>{number(total.kinesioterapiaRespiratoria + total.kinesioterapiaMotora + total.evaluaciones + total.progresiones)}</Big>
                  </div>
                  <div className="text-sm text-slate-600 mt-2">prestaciones, cada una con fecha, hora y profesional</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <div className="font-bold text-slate-900 mb-1">Qué significa para la institución</div>
                  <Points
                    items={[
                      { title: 'Trazabilidad', text: 'Qué se hizo, cuándo y a quién.' },
                      { title: 'Carga de trabajo', text: 'Visible y medible.' },
                      { title: 'Sin planillas', text: 'El dato sale del registro diario.' },
                    ]}
                  />
                </div>
              </div>
            </>
          )}
        </Slide>
      ),
    },
    {
      key: 'calidad',
      node: (
        <Slide title="Indicadores de calidad" subtitle="Calculados solos desde los registros, cada uno con su numerador y denominador">
          <Status error={failed} loading={!summary} onRetry={retryAll} />
          {summary && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <QiTile
                  title="PVE en días elegibles"
                  result={summary.qualityIndicators.qi01PveDiasElegibles}
                  detail={`${summary.qualityIndicators.qi01PveDiasElegibles.eligibleDaysWithPve} de ${summary.qualityIndicators.qi01PveDiasElegibles.eligibleDays} días`}
                />
                <QiTile
                  title="Reintubación a las 48 h"
                  result={summary.qualityIndicators.qi02Reintubacion48h}
                  detail={`${summary.qualityIndicators.qi02Reintubacion48h.reintubadas48h} reintubadas · ${summary.qualityIndicators.qi02Reintubacion48h.exitosas} exitosas`}
                />
                <QiTile
                  title="Movilización dentro de las 72 h"
                  result={summary.qualityIndicators.qi05MovilizacionPrecoz}
                  detail={`${summary.qualityIndicators.qi05MovilizacionPrecoz.episodiosATiempo} de ${summary.qualityIndicators.qi05MovilizacionPrecoz.episodiosElegibles} episodios`}
                />
                <QiTile
                  title="DAUCI en VMI de más de 7 días"
                  result={summary.qualityIndicators.qi03Dauci}
                  detail={`${summary.qualityIndicators.qi03Dauci.daucicConfirmada} de ${summary.qualityIndicators.qi03Dauci.patientsVmiMasDe7Dias} pacientes`}
                />
                <QiTile
                  title="Protocolos vigentes"
                  result={summary.qualityIndicators.qi04ProtocolosVigentes}
                  detail={`${summary.qualityIndicators.qi04ProtocolosVigentes.protocolosVigentes} de ${summary.qualityIndicators.qi04ProtocolosVigentes.protocolosPriorizados} priorizados`}
                />
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-5 mt-5">
                <div className="font-bold text-slate-900">Cómo se construyen</div>
                <p className="text-slate-600 mt-2">
                  Cada indicador muestra su numerador y su denominador. Nada se carga aparte: sale de la atención diaria. Cuando faltan datos para calcularlo, se dice, y no se
                  muestra un número inventado.
                </p>
              </div>
            </>
          )}
        </Slide>
      ),
    },
    {
      key: 'resultados',
      node: (() => {
        const months = report?.months ?? [];
        const current = months[months.length - 1];
        const weaning = months.length > 0 ? totalWeaning(months) : null;
        const protective = current?.protective.allWithinLimits;
        const pending = (['protectiveComplete', 'weaningProlonged'] as const).filter((k) => reportIndicators[k].basis.status === 'por-confirmar');
        return (
          <Slide title="Resultados clínicos" subtitle="Informe mensual de ventilación">
            <Status error={failed && !report} loading={!report} onRetry={retryAll} />
            {report && current && weaning && (
              <>
                <div className="grid md:grid-cols-3 gap-4">
                  <div className="bg-white border border-slate-200 rounded-2xl p-5">
                    <div className="font-bold text-slate-900">Días de VMI</div>
                    <div className="mt-2">
                      <Big>{number(current.vmiDays)}</Big>
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      {report.partial ? 'mes en curso' : 'mes'} · {report.ventilatedPatients} pacientes en VMI
                    </div>
                    <Spark values={months.map((m) => m.vmiDays)} labels={months.map((m) => shortMonth(m.month))} />
                  </div>
                  <div className="bg-white border border-slate-200 rounded-2xl p-5">
                    <div className="font-bold text-slate-900">Ventilación protectora</div>
                    <div className="mt-2">{protective && protective.value !== null ? <Big>{number(protective.value)}%</Big> : <Big tone="gray">—</Big>}</div>
                    <div className="text-xs text-slate-500 mt-1">
                      {protective && protective.den > 0 ? `${protective.num} de ${protective.den} mediciones dentro de los dos límites` : 'Sin mediciones suficientes'}
                    </div>
                    <Spark values={months.map((m) => m.protective.allWithinLimits.value)} labels={months.map((m) => shortMonth(m.month))} />
                  </div>
                  <div className="bg-white border border-slate-200 rounded-2xl p-5">
                    <div className="font-bold text-slate-900 mb-3">Duración del destete</div>
                    <div className="space-y-2 text-base">
                      {(['corto', 'dificil', 'prolongado'] as const).map((g) => (
                        <div key={g} className="flex items-center justify-between gap-2">
                          <span className="text-slate-700">{weaningLabels[g].split(' (')[0]}</span>
                          <span className="px-3 py-0.5 rounded-full bg-blue-100 text-blue-800 font-semibold">{weaning[g].total}</span>
                        </div>
                      ))}
                    </div>
                    <div className="text-xs text-slate-500 mt-3">Últimos {months.length} meses · adaptado de WIND</div>
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-5 mt-5">
                  <div className="font-bold text-slate-900">Mejora continua</div>
                  <p className="text-slate-600 mt-2">
                    Cada indicador admite una meta propia y un plan de acción mensual: se ve qué se acordó el mes anterior y cómo se movió el número.
                  </p>
                  {pending.length > 0 && (
                    <p className="text-xs text-amber-700 mt-3">
                      {basisStatusLabels['por-confirmar']}: los cortes de destete y de ventilación protectora se están contrastando con la bibliografía.
                    </p>
                  )}
                </div>
              </>
            )}
          </Slide>
        );
      })(),
    },
    {
      key: 'valor',
      node: (
        <Slide title="El valor para la institución" subtitle="Lo que KineTrack cambia para el servicio y para el sanatorio">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <Points
                items={[
                  { title: 'Seguridad del paciente', text: 'Criterios claros y protocolo en la extubación y el destete.' },
                  { title: 'Menos días de ventilador', text: 'Seguimiento diario del destete y de la movilización precoz.' },
                  { title: 'Continuidad', text: 'Pase de guardia y evolución consistentes entre turnos.' },
                ]}
              />
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <Points
                items={[
                  { title: 'Auditoría y acreditación', text: 'Trazabilidad completa de cada prestación.' },
                  { title: 'Indicadores sin esfuerzo', text: 'Calculados desde la atención diaria.' },
                  { title: 'Base de datos propia', text: 'Para mejorar procesos y para investigación.' },
                ]}
              />
            </div>
          </div>
          <div className="rounded-2xl p-6 mt-5 bg-blue-900 text-white">
            <div className="text-2xl font-bold">Qué sigue</div>
            <p className="mt-2 text-blue-100">
              Extender a los demás servicios del sanatorio, sumar indicadores propios de la institución y seguir sin agregar tareas a quien cuida al paciente.
            </p>
          </div>
        </Slide>
      ),
    },
  ];

  const go = useCallback((to: number) => setIndex(Math.max(0, Math.min(slides.length - 1, to))), [slides.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        go(index + 1);
      } else if (e.key === 'ArrowLeft') go(index - 1);
      else if (e.key === 'Escape' && !document.fullscreenElement) navigate('/coordinator/dashboard');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, index, navigate]);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900 flex flex-col">
      <div className="flex items-center justify-between gap-3 px-4 sm:px-6 h-12 text-slate-300 text-sm shrink-0">
        <span className="font-bold text-white">KineTrack · Vista de reunión</span>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg overflow-hidden border border-slate-700" role="group" aria-label="Período">
            {([
              ['month', 'Mes en curso'],
              ['quarter', '3 meses'],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setPeriod(value)}
                className={`px-3 py-1 ${period === value ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <button type="button" onClick={toggleFullscreen} className="p-2 rounded-lg bg-slate-800 border border-slate-700" aria-label="Pantalla completa">
            <MaximizeIcon className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => navigate('/coordinator/dashboard')} className="p-2 rounded-lg bg-slate-800 border border-slate-700" aria-label="Salir de la vista de reunión">
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      </div>

      <main className="flex-1 min-h-0 mx-2 sm:mx-6 bg-slate-50 rounded-2xl p-5 sm:p-10">{slides[index].node}</main>

      <div className="h-14 flex items-center justify-center gap-4 text-slate-300 shrink-0">
        <button type="button" onClick={() => go(index - 1)} disabled={index === 0} className="p-2 rounded-lg bg-slate-800 border border-slate-700 disabled:opacity-30" aria-label="Lámina anterior">
          <ChevronLeftIcon className="w-5 h-5" />
        </button>
        <div className="flex gap-2">
          {slides.map((s, i) => (
            <button key={s.key} type="button" onClick={() => go(i)} aria-label={`Lámina ${i + 1}`} className={`w-2.5 h-2.5 rounded-full ${i === index ? 'bg-blue-400' : 'bg-slate-600'}`} />
          ))}
        </div>
        <button type="button" onClick={() => go(index + 1)} disabled={index === slides.length - 1} className="p-2 rounded-lg bg-slate-800 border border-slate-700 disabled:opacity-30" aria-label="Lámina siguiente">
          <ChevronRightIcon className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
