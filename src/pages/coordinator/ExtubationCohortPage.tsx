import { Fragment, useEffect, useState } from 'react';
import { DownloadIcon } from 'lucide-react';
import { Header } from '../../components/ui/Header';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { CoordinatorNav } from '../../components/CoordinatorNav';
import * as dashboardApi from '../../api/dashboardApi';
import { Summary, cohortCsv, cohortVariables } from '../../utils/cohort';
import type { CohortGroup, ExtubationCohort } from '../../types';

/** Con pocos casos en un grupo, las diferencias pueden deberse al azar. */
const FEW = 10;

const today = () => new Date().toLocaleDateString('sv-SE');

function download(text: string, name: string) {
  // La marca inicial hace que Excel lea bien los acentos.
  const url = URL.createObjectURL(new Blob(['\uFEFF', text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Cell({ summary, total }: { summary: Summary; total: number }) {
  return (
    <td className="py-2.5 pl-2 text-right align-top">
      <div className="font-semibold text-gray-900">{summary.value}</div>
      {summary.range && <div className="text-xs text-gray-500 whitespace-nowrap">({summary.range})</div>}
      {summary.with < total && <div className="text-xs text-amber-700 whitespace-nowrap">n = {summary.with}</div>}
    </td>
  );
}

export function ExtubationCohortPage() {
  const [cohort, setCohort] = useState<ExtubationCohort>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setFailed(false);
    dashboardApi
      .getExtubationCohort()
      .then((result) => alive && setCohort(result))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [attempt]);

  const of = (group: CohortGroup) => cohort?.rows.filter((r) => r.group === group) ?? [];
  const success = of('exito');
  const failure = of('fracaso');
  const followed = success.length + failure.length;

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      <Header title="Reintubación 48 h" showBack />
      <CoordinatorNav />

      <main className="max-w-2xl mx-auto p-4 space-y-4">
        {failed && (
          <Card className="text-center space-y-3">
            <p className="text-red-600">No se pudo cargar la comparación.</p>
            <Button type="button" variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
              Reintentar
            </Button>
          </Card>
        )}
        {!failed && !cohort && <p className="text-sm text-gray-500">Cargando...</p>}

        {cohort && (
          <>
            <Card>
              <div className="text-3xl font-bold text-gray-900">{followed > 0 ? `${Math.round((failure.length / followed) * 100)} %` : '—'}</div>
              <p className="text-sm text-gray-600">
                {followed > 0
                  ? `${failure.length} de ${followed} pacientes reintubados dentro de las 48 h`
                  : 'Todavía no hay extubaciones programadas con 48 h de seguimiento'}
              </p>
              <p className="text-xs text-gray-500 mt-2">Primera extubación programada de cada paciente, de todo lo registrado en la app.</p>
            </Card>

            <Card>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-gray-500">
                    <th className="text-left font-medium pb-2">Característica</th>
                    <th className="text-right font-semibold pb-2 pl-2 text-green-800">Éxito ({success.length})</th>
                    <th className="text-right font-semibold pb-2 pl-2 text-red-700">Fracaso ({failure.length})</th>
                  </tr>
                </thead>
                <tbody>
                  {cohortVariables.map((variable, i) => (
                    <Fragment key={variable.label}>
                      {variable.section !== cohortVariables[i - 1]?.section && (
                        <tr>
                          <th colSpan={3} className="text-left text-xs uppercase tracking-wide text-gray-500 pt-3 pb-1">
                            {variable.section}
                          </th>
                        </tr>
                      )}
                      <tr className="border-t border-gray-100">
                        <th scope="row" className="py-2.5 text-left font-normal text-gray-700 align-top">
                          {variable.label}
                        </th>
                        <Cell summary={variable.of(success)} total={success.length} />
                        <Cell summary={variable.of(failure)} total={failure.length} />
                      </tr>
                    </Fragment>
                  ))}
                </tbody>
              </table>
              <p className="text-xs text-gray-500 mt-3">Números: mediana (rango intercuartílico). Porcentajes: sobre quienes tienen el dato. “n” aparece cuando faltan datos: es cuántos pacientes lo tienen.</p>
              {Math.min(success.length, failure.length) < FEW && (
                <p className="text-xs text-amber-800 mt-2">Con menos de {FEW} pacientes en un grupo, las diferencias pueden deberse al azar.</p>
              )}
            </Card>

            <Card>
              <h3 className="text-sm font-bold text-gray-900 mb-2">Fuera de la comparación</h3>
              <dl className="text-sm text-gray-700 space-y-1">
                {[
                  ['Fallecidos dentro de las 48 h sin reintubar', of('fallecido').length],
                  ['Derivados a otra institución dentro de las 48 h', of('sin-seguimiento').length],
                  ['Con menos de 48 h de seguimiento', of('pendiente').length],
                  ['Solo extubación accidental', cohort.onlyAccidental],
                  ['Salieron de VMI sin extubación registrada', cohort.withoutRecordedExtubation],
                ].map(([label, count]) => (
                  <div key={label} className="flex justify-between gap-3">
                    <dt>{label}</dt>
                    <dd className="font-semibold">{count}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-xs text-gray-500 mt-2">Pacientes con VMI registrada: {cohort.ventilatedPatients}.</p>
            </Card>

            <Button
              type="button"
              fullWidth
              disabled={cohort.rows.length === 0}
              onClick={() => download(cohortCsv(cohort.rows), `extubaciones-${today()}.csv`)}
              className="flex items-center justify-center gap-2"
            >
              <DownloadIcon className="w-5 h-5" />
              Descargar datos sin nombres (CSV)
            </Button>
            <p className="text-xs text-gray-500">Sin nombre, cama, fechas ni textos libres. Compartilo solo con quien deba analizarlo.</p>
          </>
        )}
      </main>
    </div>
  );
}
