import { ReactNode, useEffect, useState } from 'react';
import { Header } from '../../components/ui/Header';
import { Card } from '../../components/ui/Card';
import { CoordinatorNav } from '../../components/CoordinatorNav';
import * as dashboardApi from '../../api/dashboardApi';
import type { ExecutiveView } from '../../types';

/**
 * Vista ejecutiva (coordinación / dirección médica): la actividad del Servicio en un período, para leer de un
 * vistazo. Todas las cifras salen de registros existentes; no estima ni completa lo que no se cargó.
 */

type Preset = '7d' | '30d' | 'month' | 'prev-month' | 'custom';

const BA = 'America/Argentina/Buenos_Aires';
const dayInBA = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: BA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const shiftDay = (key: string, n: number) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

function rangeFor(preset: Exclude<Preset, 'custom'>, now = new Date()) {
  const today = dayInBA(now);
  if (preset === '7d') return { from: shiftDay(today, -6), to: today };
  if (preset === '30d') return { from: shiftDay(today, -29), to: today };
  if (preset === 'month') return { from: `${today.slice(0, 7)}-01`, to: today };
  const firstOfMonth = `${today.slice(0, 7)}-01`;
  const lastPrev = shiftDay(firstOfMonth, -1);
  return { from: `${lastPrev.slice(0, 7)}-01`, to: lastPrev };
}

const PRESETS: { key: Exclude<Preset, 'custom'>; label: string }[] = [
  { key: '7d', label: 'Últimos 7 días' },
  { key: '30d', label: 'Últimos 30 días' },
  { key: 'month', label: 'Mes actual' },
  { key: 'prev-month', label: 'Mes anterior' },
];

const SUPPORT: Record<string, { label: string; color: string }> = {
  imv: { label: 'VMI', color: '#dc2626' },
  niv: { label: 'VNI', color: '#f97316' },
  hfnc: { label: 'CAF', color: '#eab308' },
  'conventional-oxygen': { label: 'O₂ convencional', color: '#0ea5e9' },
  'room-air': { label: 'Aire ambiente', color: '#10b981' },
  traqueostomia: { label: 'Traqueostomía', color: '#8b5cf6' },
};
const nf = new Intl.NumberFormat('es-AR');
const n1 = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });
const fmtDay = (key: string) => key.split('-').reverse().join('/');

function Kpi({ label, value, children }: { label: string; value: number; children?: ReactNode }) {
  return (
    <Card className="!p-4">
      <div className="text-sm text-gray-500">{label}</div>
      <div className="text-4xl font-bold text-gray-900 leading-tight">{nf.format(value)}</div>
      {children && <div className="text-xs text-gray-500 mt-1">{children}</div>}
    </Card>
  );
}

export function ExecutiveViewPage() {
  const [preset, setPreset] = useState<Preset>('month');
  const [range, setRange] = useState(() => rangeFor('month'));
  const [view, setView] = useState<ExecutiveView | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validRange = /^\d{4}-\d{2}-\d{2}$/.test(range.from) && /^\d{4}-\d{2}-\d{2}$/.test(range.to) && range.from <= range.to;

  useEffect(() => {
    if (!validRange) {
      setError('El período es inválido: la fecha inicial debe ser anterior o igual a la final.');
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    dashboardApi
      .getExecutiveView(range.from, range.to)
      .then((v) => !cancelled && setView(v))
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : 'No se pudo cargar la vista ejecutiva'))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [range, validRange]);

  const supportRows = view?.soportes.filas.filter((f) => f.pacientesDia.total > 0 && SUPPORT[f.support]) ?? [];
  const totalSupportDays = supportRows.reduce((a, f) => a + f.pacientesDia.total, 0);
  const egresos = (reason: string) => view?.egresos.find((e) => e.reason === reason)?.n ?? 0;
  const altas = egresos('discharge');
  const pases = egresos('transfer-ward');
  const resultado = view?.trayectoriaVmi.resultado48h;

  return (
    <div className="min-h-screen bg-gray-50 pb-28">
      <Header title="Vista ejecutiva" />
      <CoordinatorNav />

      <main className="max-w-4xl mx-auto p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex gap-2 flex-wrap">
            {PRESETS.map((p) => (
              <button
                key={p.key}
                onClick={() => {
                  setPreset(p.key);
                  setRange(rangeFor(p.key));
                }}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${preset === p.key ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200 text-gray-600'}`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 text-sm sm:ml-auto">
            <input type="date" value={range.from} onChange={(e) => { setPreset('custom'); setRange((r) => ({ ...r, from: e.target.value })); }} className="flex-1 min-w-0 border-2 border-gray-200 rounded-lg px-2 py-1" aria-label="Desde" />
            <span className="text-gray-400">a</span>
            <input type="date" value={range.to} onChange={(e) => { setPreset('custom'); setRange((r) => ({ ...r, to: e.target.value })); }} className="flex-1 min-w-0 border-2 border-gray-200 rounded-lg px-2 py-1" aria-label="Hasta" />
          </div>
        </div>

        {loading && <p className="text-gray-500">Cargando...</p>}
        {error && <p className="text-red-600">{error}</p>}

        {view && !error && (
          <>
            <p className="text-sm text-gray-600">
              Actividad del Servicio de Kinesiología · del {fmtDay(view.periodo.desde)} al {fmtDay(view.periodo.hasta)}
            </p>

            <Card className="!p-5 !bg-blue-600 !border-blue-600">
              <div className="text-sm text-blue-100">Prestaciones kinésicas</div>
              <div className="text-6xl font-bold text-white leading-tight">{nf.format(view.prestaciones.total)}</div>
              <div className="text-sm text-blue-100 mt-1">
                {nf.format(view.prestaciones.ktr.total)} respiratorias · {nf.format(view.prestaciones.ktm.total)} motoras ·{' '}
                {n1.format(view.prestaciones.total / view.periodo.dias)} por día en promedio
              </div>
            </Card>

            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
              <Kpi label="Pacientes en seguimiento" value={view.pacientes.unicos.total}>
                UCI {nf.format(view.pacientes.unicos.uci)} · sala {nf.format(view.pacientes.unicos.sala)}
              </Kpi>
              <Kpi label="Pacientes en ventilación mecánica" value={view.trayectoriaVmi.pacientes}>
                {nf.format(view.soportes.filas.find((f) => f.support === 'imv')?.pacientesDia.total ?? 0)} días de VMI acompañados
              </Kpi>
              <Kpi label="Controles de soporte respiratorio" value={view.prestaciones.ktr.desdeMonitorizacion}>
                monitorizaciones de ventilación y oxígeno
              </Kpi>
              <Kpi label="Pruebas de ventilación espontánea" value={view.trayectoriaVmi.pve.realizadas}>
                {nf.format(view.trayectoriaVmi.pve.exitosas)} exitosas
              </Kpi>
              <Kpi label="Extubaciones programadas" value={view.trayectoriaVmi.extubacion.programadas}>
                {resultado && resultado.reintubacion.den > 0
                  ? `${nf.format(resultado.sinReintubacion)} de ${nf.format(resultado.reintubacion.den)} con 48 h cumplidas sin reintubación`
                  : 'todavía sin 48 h de seguimiento'}
              </Kpi>
              <Kpi label="Altas y pases a sala" value={altas + pases}>
                {nf.format(altas)} altas · {nf.format(pases)} pases a sala
              </Kpi>
            </div>

            {totalSupportDays > 0 && (
              <Card className="!p-4">
                <h2 className="text-base font-bold text-gray-900 mb-3">Soporte respiratorio que acompañamos</h2>
                <div className="flex h-7 rounded-lg overflow-hidden bg-gray-100" role="img" aria-label="Pacientes-día por soporte">
                  {supportRows.map((f) => (
                    <div key={f.support} style={{ width: `${(f.pacientesDia.total / totalSupportDays) * 100}%`, background: SUPPORT[f.support].color }} />
                  ))}
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-1 mt-3 text-sm text-gray-700">
                  {supportRows.map((f) => (
                    <span key={f.support}>
                      <span className="inline-block w-2.5 h-2.5 rounded-sm mr-1.5" style={{ background: SUPPORT[f.support].color }} />
                      {SUPPORT[f.support].label} <span className="font-semibold">{n1.format((f.pacientesDia.total / totalSupportDays) * 100)} %</span>
                    </span>
                  ))}
                </div>
                <p className="text-xs text-gray-500 mt-2">{nf.format(view.transiciones.total)} cambios de soporte registrados en el período.</p>
              </Card>
            )}
          </>
        )}
      </main>
    </div>
  );
}
