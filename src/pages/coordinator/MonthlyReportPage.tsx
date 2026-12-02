import { FormEvent, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeftIcon, ChevronRightIcon, CopyIcon } from 'lucide-react';
import { Header } from '../../components/ui/Header';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SaveButton } from '../../components/ui/SaveButton';
import { CoordinatorNav } from '../../components/CoordinatorNav';
import * as dashboardApi from '../../api/dashboardApi';
import { attempt, notifyError, notifySuccess } from '../../utils/notify';
import { copyText } from '../../utils/clipboard';
import {
  type Basis,
  type BasisStatus,
  addMonths,
  basisStatusLabels,
  drivingPressureBasis,
  formatValue,
  goalMet,
  goalText,
  intervalText,
  isWide,
  monthName,
  number,
  reportIndicators,
  shortMonth,
  teamSummary,
  thisMonth,
  totalWeaning,
  weaningLabels,
} from '../../utils/monthlyReport';
import type { MonthlyReport, ReportIndicatorKey, WeaningGroup } from '../../types';

function GoalEditor({ indicatorKey, target, onSaved }: { indicatorKey: ReportIndicatorKey; target?: number; onSaved: (target: number | null) => void }) {
  const indicator = reportIndicators[indicatorKey];
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async (next: number | null) => {
    setSaving(true);
    const ok = await attempt(
      async () => {
        await dashboardApi.saveMonthlyGoal(indicatorKey, next);
        onSaved(next);
      },
      { success: next === null ? 'Meta quitada' : 'Meta guardada', detail: indicator.label, failure: 'No se pudo guardar la meta' }
    );
    setSaving(false);
    if (ok) setEditing(false);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = Number(value.replace(',', '.'));
    if (value.trim() === '' || !Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
      notifyError('La meta tiene que ser un número entre 0 y 100');
      return;
    }
    void save(parsed);
  };

  if (!editing) {
    return (
      <button
        type="button"
        className="text-sm font-semibold text-blue-700 py-1"
        onClick={() => {
          setValue(target === undefined ? '' : String(target).replace('.', ','));
          setEditing(true);
        }}
        aria-label={`${target === undefined ? 'Definir' : 'Cambiar'} meta de ${indicator.label}`}
      >
        {target === undefined ? 'Definir meta' : 'Cambiar'}
      </button>
    );
  }
  return (
    <form onSubmit={submit} className="w-full flex flex-wrap items-center gap-2 pt-2">
      <label className="text-sm text-gray-700 flex items-center gap-2">
        Meta {indicator.better === 'higher' ? '≥' : '≤'}
        <input
          autoFocus
          inputMode="decimal"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="w-20 rounded-lg border border-gray-300 px-3 py-2 text-base"
        />
        {indicator.per100Days ? 'por 100 días' : '%'}
      </label>
      <SaveButton saving={saving} className="!py-2 !px-4 text-sm">
        Guardar
      </SaveButton>
      {target !== undefined && (
        <button type="button" disabled={saving} className="text-sm text-red-700 py-2" onClick={() => void save(null)}>
          Quitar
        </button>
      )}
      <button type="button" disabled={saving} className="text-sm text-gray-600 py-2" onClick={() => setEditing(false)}>
        Cancelar
      </button>
    </form>
  );
}

const basisTone: Record<BasisStatus, string> = {
  unidad: 'bg-gray-100 text-gray-700',
  referencia: 'bg-green-50 text-green-800',
  'por-confirmar': 'bg-amber-50 text-amber-800',
};

/** En qué se apoya lo que se muestra: qué mide, de dónde sale y qué falta confirmar. */
function BasisNote({ basis }: { basis: Basis }) {
  return (
    <details className="mt-1 text-xs text-gray-700">
      <summary className="cursor-pointer py-1 font-semibold text-gray-600">Fundamento</summary>
      <div className="pb-1 space-y-1">
        <span className={`inline-block rounded-full px-2 py-0.5 font-semibold ${basisTone[basis.status]}`}>{basisStatusLabels[basis.status]}</span>
        <p>{basis.text}</p>
        {basis.refs?.map((ref) => (
          <p key={ref.url}>
            <a href={ref.url} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline">
              {ref.label}
            </a>
          </p>
        ))}
      </div>
    </details>
  );
}

function DrivingPressureRow({ report }: { report: MonthlyReport }) {
  const current = report.months[report.months.length - 1].protective.drivingPressure;
  return (
    <div className="py-3 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-gray-900">Driving pressure (meseta − PEEP)</h3>
          <p className="text-xs text-gray-500">
            {current.n > 0 ? `Mediana de ${current.n} monitorizaciones con meseta · solo informativa, sin meta` : 'Sin datos este mes'}
          </p>
        </div>
        <div className="text-right">
          <div className="text-2xl font-bold text-gray-900 whitespace-nowrap">{current.median === null ? '—' : number(current.median)}</div>
          <div className="text-xs text-gray-500">cmH₂O</div>
        </div>
      </div>
      <ol className="grid grid-cols-6 gap-1 mt-2" aria-label="Driving pressure: últimos meses">
        {report.months.map((m, i) => (
          <li key={m.month} className={`rounded-md py-1 text-center ${i === report.months.length - 1 ? 'bg-blue-50' : 'bg-gray-50'}`}>
            <div className="text-[11px] text-gray-500">{shortMonth(m.month)}</div>
            <div className="text-xs font-semibold text-gray-800">
              {m.protective.drivingPressure.median === null ? '—' : number(m.protective.drivingPressure.median)}
            </div>
          </li>
        ))}
      </ol>
      <BasisNote basis={drivingPressureBasis} />
    </div>
  );
}

function IndicatorRow({
  report,
  indicatorKey,
  onGoal,
}: {
  report: MonthlyReport;
  indicatorKey: ReportIndicatorKey;
  onGoal: (key: ReportIndicatorKey, target: number | null) => void;
}) {
  const indicator = reportIndicators[indicatorKey];
  const current = report.months[report.months.length - 1].indicators[indicatorKey];
  const target = report.goals[indicatorKey];
  const met = goalMet(indicator, current.value, target);
  const interval = intervalText(indicator, current);

  return (
    <div className="py-3 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-gray-900">{indicator.label}</h3>
          <p className="text-xs text-gray-500">{current.den > 0 ? indicator.detail(current) : 'Sin datos este mes'}</p>
        </div>
        <div className="text-right">
          <div className="text-2xl font-bold text-gray-900 whitespace-nowrap">{formatValue(indicator, current.value)}</div>
          {indicator.per100Days && <div className="text-xs text-gray-500">por 100 días</div>}
        </div>
      </div>

      <ol className="grid grid-cols-6 gap-1 mt-2" aria-label={`${indicator.label}: últimos meses`}>
        {report.months.map((m, i) => (
          <li
            key={m.month}
            className={`rounded-md py-1 text-center ${i === report.months.length - 1 ? 'bg-blue-50' : 'bg-gray-50'}`}
          >
            <div className="text-[11px] text-gray-500">{shortMonth(m.month)}</div>
            <div className="text-xs font-semibold text-gray-800">
              {m.indicators[indicatorKey].value === null ? '—' : number(m.indicators[indicatorKey].value!)}
            </div>
          </li>
        ))}
      </ol>

      {interval && (
        <p className="text-xs text-gray-600 mt-2">
          Intervalo de confianza 95 %: {interval}
          {isWide(indicator, current) && <span className="text-amber-800"> · rango amplio: con pocos casos el valor puede variar mucho por azar</span>}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-x-3 mt-1">
        {target !== undefined && (
          <span className={`text-sm ${met === null ? 'text-gray-600' : met ? 'text-green-800' : 'text-red-700'}`}>
            Meta {goalText(indicator, target)}
            {met !== null && (met ? ' · cumplida' : ' · no cumplida')}
          </span>
        )}
        <GoalEditor indicatorKey={indicatorKey} target={target} onSaved={(next) => onGoal(indicatorKey, next)} />
      </div>
      <BasisNote basis={indicator.basis} />
    </div>
  );
}

export function MonthlyReportPage() {
  const navigate = useNavigate();
  const [month, setMonth] = useState(thisMonth);
  const [report, setReport] = useState<MonthlyReport>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  // Lo escrito y todavía sin guardar se conserva al cambiar de mes.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savingPlan, setSavingPlan] = useState(false);

  useEffect(() => {
    let alive = true;
    setFailed(false);
    setReport(undefined);
    dashboardApi
      .getMonthlyReport(month)
      .then((result) => alive && setReport(result))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [month, retry]);

  const current = report?.months[report.months.length - 1];
  const savedText = report?.plan?.text ?? '';
  const plan = drafts[month] ?? savedText;
  const dirty = plan.trim() !== savedText;

  const setGoal = (key: ReportIndicatorKey, target: number | null) =>
    setReport((prev) => {
      if (!prev) return prev;
      const goals = { ...prev.goals };
      if (target === null) delete goals[key];
      else goals[key] = target;
      return { ...prev, goals };
    });

  const savePlan = async (event: FormEvent) => {
    event.preventDefault();
    const target = month;
    const text = plan.trim();
    setSavingPlan(true);
    await attempt(
      async () => {
        const result = await dashboardApi.saveMonthlyPlan(target, text);
        setReport((prev) => (prev?.month === target ? { ...prev, plan: result.plan } : prev));
        setDrafts(({ [target]: _saved, ...rest }) => rest);
      },
      { success: text ? 'Plan guardado' : 'Plan borrado', detail: monthName(target), failure: 'No se pudo guardar el plan' }
    );
    setSavingPlan(false);
  };

  const copy = async () => {
    if (!report) return;
    try {
      await copyText(teamSummary(report, plan));
      notifySuccess('Resumen copiado', 'Pegalo en el chat del equipo');
    } catch (error) {
      notifyError('No se pudo copiar el resumen', error);
    }
  };

  const rows = (keys: ReportIndicatorKey[]) =>
    report && keys.map((key) => <IndicatorRow key={`${month}-${key}`} report={report} indicatorKey={key} onGoal={setGoal} />);

  const total = report && totalWeaning(report.months);
  const weaningCell = (count: { total: number; deaths: number }) => (
    <td className="py-2 pl-2 text-right align-top">
      <span className="font-semibold text-gray-900">{count.total}</span>
      {count.deaths > 0 && <div className="text-xs text-gray-500 whitespace-nowrap">{count.deaths} fallec.</div>}
    </td>
  );

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      <Header title="Informe mensual" showBack />
      <CoordinatorNav />

      <main className="max-w-2xl mx-auto p-4 space-y-4">
        <Card className="!p-3">
          <div className="flex items-center justify-between">
            <button type="button" className="p-3 text-gray-700" onClick={() => setMonth(addMonths(month, -1))} aria-label="Mes anterior">
              <ChevronLeftIcon className="w-6 h-6" />
            </button>
            <div className="text-center">
              <h2 className="text-lg font-bold text-gray-900 first-letter:uppercase">{monthName(month)}</h2>
              {report && (
                <p className="text-xs text-gray-500">
                  {report.partial ? 'Mes en curso · ' : ''}
                  {report.ventilatedPatients} pacientes en VMI
                </p>
              )}
            </div>
            <button
              type="button"
              className="p-3 text-gray-700 disabled:opacity-30"
              disabled={month >= thisMonth()}
              onClick={() => setMonth(addMonths(month, 1))}
              aria-label="Mes siguiente"
            >
              <ChevronRightIcon className="w-6 h-6" />
            </button>
          </div>
        </Card>

        {failed && (
          <Card className="text-center space-y-3">
            <p className="text-red-600">No se pudo cargar el informe.</p>
            <Button type="button" variant="secondary" onClick={() => setRetry((n) => n + 1)}>
              Reintentar
            </Button>
          </Card>
        )}
        {!failed && !report && <p className="text-sm text-gray-500">Cargando...</p>}

        {report && current && total && (
          <>
            <section>
              <h2 className="text-lg font-bold text-gray-900 mb-2">Ventilación mecánica</h2>
              <Card className="!p-4 divide-y divide-gray-100">
                <div className="pb-3 flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900">Días de VMI</h3>
                    <p className="text-xs text-gray-500">{number(current.intubationDays)} con tubo (sin traqueostomía)</p>
                  </div>
                  <div className="text-2xl font-bold text-gray-900">{number(current.vmiDays)}</div>
                </div>
                {rows(['unplannedExtubation', 'reintubation48h', 'pve', 'earlyMobilization'])}
              </Card>
            </section>

            <section>
              <h2 className="text-lg font-bold text-gray-900">Ventilación protectora</h2>
              <p className="text-xs text-gray-500 mb-2">
                {current.protective.controlled} monitorizaciones en modos controlados. Cada límite se calcula solo donde se midió.
              </p>
              <Card className="!p-4 divide-y divide-gray-100">
                {rows(['protectiveVt', 'protectivePplat'])}
                <DrivingPressureRow report={report} />
                {rows(['protectiveComplete'])}
              </Card>
              <p className="text-xs text-gray-600 mt-2">
                {current.protective.allWithinLimits.den > 0 &&
                  `De las ${current.protective.allWithinLimits.den} con Vt/kg y meseta cargados, ${current.protective.allWithinLimits.num} dentro de los dos límites. `}
                {current.protective.otherModes > 0 && `En PSV u otros modos (no incluidas): ${current.protective.otherModes}.`}
              </p>
              {report.missingPredictedWeight.length > 0 && (
                <Card className="!p-4 mt-3">
                  <h3 className="text-sm font-bold text-gray-900">Sin peso predicho ({report.missingPredictedWeight.length})</h3>
                  <p className="text-xs text-gray-500 mb-2">
                    Cargá sexo y talla en la ficha. Vale para las monitorizaciones siguientes; las anteriores no se recalculan.
                  </p>
                  <ul className="divide-y divide-gray-100">
                    {report.missingPredictedWeight.map((p) => (
                      <li key={p.id}>
                        <button
                          type="button"
                          className="w-full flex items-center justify-between gap-3 py-2 text-left text-sm"
                          onClick={() => navigate(`/patient/${p.id}`)}
                        >
                          <span className="text-gray-900">{p.alias}</span>
                          <span className="text-xs text-gray-500 flex items-center gap-1">
                            {p.active ? `${p.sector} · cama ${p.bed}` : 'Caso cerrado'}
                            <ChevronRightIcon className="w-4 h-4" />
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </section>

            <section>
              <h2 className="text-lg font-bold text-gray-900">Duración del destete</h2>
              <p className="text-xs text-gray-500 mb-2">
                Cada paciente cuenta en el mes de su primer intento de separación. Adaptación de la clasificación WIND: los cortes exactos se están
                contrastando con el artículo (ver Fundamento).
              </p>
              <Card className="!p-4">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-gray-500">
                      <th className="text-left font-medium pb-2">Destete</th>
                      <th className="text-right font-semibold pb-2 pl-2 first-letter:uppercase">{shortMonth(month)}</th>
                      <th className="text-right font-semibold pb-2 pl-2 whitespace-nowrap">6 meses</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(Object.keys(weaningLabels) as WeaningGroup[]).map((group) => (
                      <tr key={group} className="border-t border-gray-100">
                        <th scope="row" className="py-2 text-left font-normal text-gray-700 align-top">
                          {weaningLabels[group]}
                        </th>
                        {weaningCell(current.weaning[group])}
                        {weaningCell(total[group])}
                      </tr>
                    ))}
                    <tr className="border-t border-gray-100">
                      <th scope="row" className="py-2 text-left font-normal text-gray-700">
                        Salió de VMI sin extubación registrada
                      </th>
                      {weaningCell({ total: current.weaning.unrecorded, deaths: 0 })}
                      {weaningCell({ total: total.unrecorded, deaths: 0 })}
                    </tr>
                  </tbody>
                </table>
                <p className="text-xs text-gray-600 mt-2">En VMI este mes y todavía sin intento: {report.withoutAttempt}.</p>
                <div className="border-t border-gray-100 mt-3 pt-3">{rows(['weaningProlonged'])}</div>
              </Card>
            </section>

            <section>
              <h2 className="text-lg font-bold text-gray-900 mb-2">Plan de acción</h2>
              <Card className="!p-4 space-y-3">
                {report.previousPlan && (
                  <div className="rounded-lg bg-gray-50 p-3">
                    <h3 className="text-xs font-semibold text-gray-600">Lo acordado en {monthName(addMonths(month, -1))}</h3>
                    <p className="text-sm text-gray-800 whitespace-pre-wrap">{report.previousPlan.text}</p>
                  </div>
                )}
                <form onSubmit={savePlan} className="space-y-3">
                  <label className="block text-sm text-gray-700">
                    Qué se va a hacer, quién y para cuándo
                    <textarea
                      value={plan}
                      onChange={(e) => setDrafts((prev) => ({ ...prev, [month]: e.target.value }))}
                      maxLength={2000}
                      rows={5}
                      className="mt-1 w-full rounded-lg border border-gray-300 p-3 text-base"
                    />
                  </label>
                  <p className="text-xs text-gray-500">Sin nombres de pacientes: se copia en el resumen para el equipo.</p>
                  <SaveButton saving={savingPlan} disabled={!dirty} fullWidth>
                    Guardar plan
                  </SaveButton>
                  {report.plan && !dirty && (
                    <p className="text-xs text-gray-500">
                      Guardado el {new Date(report.plan.updatedAt).toLocaleDateString('es-AR')} por {report.plan.updatedBy}.
                    </p>
                  )}
                </form>
              </Card>
            </section>

            <Button type="button" fullWidth onClick={() => void copy()} className="flex items-center justify-center gap-2">
              <CopyIcon className="w-5 h-5" />
              Copiar resumen para el equipo
            </Button>

            <details className="text-sm text-gray-700 bg-white border border-gray-100 rounded-2xl p-4">
              <summary className="font-semibold text-gray-900 cursor-pointer">Cómo se calcula</summary>
              <ul className="list-disc pl-5 mt-2 space-y-1">
                <li>Los meses se cortan en horario argentino. El mes en curso llega hasta ahora.</li>
                <li>Días de VMI: horas en ventilación invasiva divididas por 24.</li>
                <li>Extubaciones no programadas: las marcadas como accidentales al cambiar el soporte, cada 100 días con tubo.</li>
                <li>PVE, reintubación y movilización precoz: igual que en el panel de coordinación.</li>
                <li>
                  Ventilación protectora: monitorizaciones en volumen o presión control. En PSV no se evalúa. La driving pressure (meseta menos
                  PEEP) se informa como mediana, sin límite.
                </li>
                <li>
                  Intervalo de confianza 95 %: porcentajes con el método de Wilson y tasas por 100 días con Poisson exacto. Muestra cuánto puede
                  moverse el valor por azar con ese número de casos. Supone observaciones independientes: si un mismo paciente aporta varias
                  (días de PVE, monitorizaciones), el intervalo real es algo más ancho.
                </li>
                <li>Cada indicador tiene su “Fundamento”: si es definición de la unidad, si tiene referencia o si el corte falta confirmarlo.</li>
                <li>
                  Destete: intento es una PVE o una extubación; con traqueostomía, 24 h sin ventilador. Éxito es pasar 7 días sin volver al
                  ventilador ni fallecer, o irse de alta antes. El alta se toma del cierre del caso.
                </li>
                <li>“Fallec.”: destetes que terminaron con el fallecimiento del paciente.</li>
              </ul>
            </details>
          </>
        )}
      </main>
    </div>
  );
}
