import { ReactNode, useEffect, useMemo, useState } from 'react';
import { Header } from '../../components/ui/Header';
import { Card } from '../../components/ui/Card';
import { CoordinatorNav } from '../../components/CoordinatorNav';
import * as dashboardApi from '../../api/dashboardApi';
import type { ExecBySector, ExecRatio, ExecutiveView } from '../../types';

/**
 * Vista ejecutiva (coordinación / dirección médica): qué demanda atiende el Servicio y cómo transitan los
 * pacientes críticos. Usa solo registros existentes: no completa ni infiere eventos que no se cargaron.
 * Cada porcentaje se muestra con su numerador y su denominador; sin denominador figura "no calculable".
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
const supportLabel = (s: string) => {
  if (SUPPORT[s]) return SUPPORT[s].label;
  if (s === 'ninguno') return 'Ninguno registrado';
  if (s.startsWith('egreso:')) return `Egreso: ${EXIT_REASON[s.slice(7)] ?? s.slice(7)}`;
  return s;
};
const supportColor = (s: string) => SUPPORT[s]?.color ?? '#9ca3af';

const EXIT_REASON: Record<string, string> = {
  discharge: 'alta',
  deceased: 'fallecimiento',
  'transfer-ward': 'pase a sala',
  'transfer-facility': 'derivación',
  'sin-motivo': 'sin motivo cargado',
};

const nf = new Intl.NumberFormat('es-AR');
const n1 = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });
const fmtDay = (key: string) => key.split('-').reverse().join('/');

const pct = (r: ExecRatio) => (r.percentage === null ? '—' : `${n1.format(r.percentage)} %`);
const ofDen = (r: ExecRatio) => `${nf.format(r.num)} de ${nf.format(r.den)}`;

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <div>
        <h2 className="text-lg font-bold text-gray-900">{title}</h2>
        {hint && <p className="text-xs text-gray-500">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function Split({ value, label = 'UCI / sala' }: { value: ExecBySector; label?: string }) {
  return (
    <div className="text-xs text-gray-500 mt-1">
      {label}: <span className="font-semibold text-gray-700">{nf.format(value.uci)}</span> / <span className="font-semibold text-gray-700">{nf.format(value.sala)}</span>
      {value.otro > 0 && <> · otro sector: {nf.format(value.otro)}</>}
    </div>
  );
}

function Kpi({ label, value, children }: { label: string; value: string; children?: ReactNode }) {
  return (
    <Card className="!p-4">
      <div className="text-xs text-gray-500">{label}</div>
      <div className="text-3xl font-bold text-gray-900 leading-tight">{value}</div>
      {children}
    </Card>
  );
}

/** Una cifra con su denominador; si no se puede calcular lo dice, en vez de mostrar un 0 %. */
function RatioLine({ label, r, note }: { label: string; r: ExecRatio; note?: string }) {
  return (
    <div className="py-2 border-b border-gray-100 last:border-0">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm text-gray-700">{label}</span>
        {r.calculable ? (
          <span className="text-sm font-bold text-gray-900 whitespace-nowrap">
            {pct(r)} <span className="text-xs font-normal text-gray-500">({ofDen(r)})</span>
          </span>
        ) : (
          <span className="text-xs font-semibold text-amber-700 whitespace-nowrap">No calculable · sin denominador</span>
        )}
      </div>
      {r.calculable && (
        <div className="h-1.5 bg-gray-100 rounded-full mt-1.5 overflow-hidden">
          <div className="h-full bg-blue-500" style={{ width: `${Math.min(100, r.percentage ?? 0)}%` }} />
        </div>
      )}
      {note && <div className="text-xs text-gray-500 mt-1">{note}</div>}
    </div>
  );
}

function Step({ n, title, big, sub, children }: { n: number; title: string; big: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="flex-1 min-w-[10rem] bg-white rounded-xl border border-gray-200 p-3">
      <div className="text-[11px] font-semibold text-blue-600">PASO {n}</div>
      <div className="text-xs text-gray-600">{title}</div>
      <div className="text-2xl font-bold text-gray-900 leading-tight">{big}</div>
      {sub && <div className="text-xs text-gray-500">{sub}</div>}
      {children && <div className="mt-2 space-y-0.5 text-xs text-gray-600">{children}</div>}
    </div>
  );
}

const Row = ({ k, v }: { k: string; v: string | number }) => (
  <div className="flex justify-between gap-2">
    <span>{k}</span>
    <span className="font-semibold text-gray-800">{typeof v === 'number' ? nf.format(v) : v}</span>
  </div>
);

/** Cobertura por día; con períodos largos se agrupa por semana para que se lea. */
function CoverageBars({ days }: { days: ExecutiveView['cobertura']['porDia'] }) {
  const groups = useMemo(() => {
    const size = days.length > 31 ? 7 : 1;
    const out: { label: string; activos: number; conRegistro: number }[] = [];
    for (let i = 0; i < days.length; i += size) {
      const chunk = days.slice(i, i + size);
      out.push({
        label: size === 1 ? fmtDay(chunk[0].day).slice(0, 5) : `${fmtDay(chunk[0].day).slice(0, 5)} a ${fmtDay(chunk[chunk.length - 1].day).slice(0, 5)}`,
        activos: chunk.reduce((a, d) => a + d.activos, 0),
        conRegistro: chunk.reduce((a, d) => a + d.conRegistro, 0),
      });
    }
    return out;
  }, [days]);
  if (groups.length === 0) return null;
  return (
    <div className="mt-3">
      <div className="text-xs text-gray-500 mb-1">Pacientes-día con algún registro de seguimiento, por {days.length > 31 ? 'semana' : 'día'}</div>
      <div className="flex items-end gap-0.5 h-16">
        {groups.map((g) => {
          const p = g.activos > 0 ? (g.conRegistro / g.activos) * 100 : null;
          return (
            <div key={g.label} className="flex-1 h-full flex items-end bg-gray-50 rounded-sm" title={`${g.label}: ${g.conRegistro} de ${g.activos}${p === null ? '' : ` (${n1.format(p)} %)`}`}>
              <div className="w-full bg-blue-500 rounded-sm" style={{ height: `${p ?? 0}%` }} />
            </div>
          );
        })}
      </div>
      <div className="flex justify-between text-[10px] text-gray-400 mt-0.5">
        <span>{groups[0].label}</span>
        <span>{groups[groups.length - 1].label}</span>
      </div>
    </div>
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

  const supportRows = view?.soportes.filas.filter((f) => f.pacientesDia.total > 0 || SUPPORT[f.support]) ?? [];
  const totalSupportDays = supportRows.reduce((a, f) => a + f.pacientesDia.total, 0);

  return (
    <div className="min-h-screen bg-gray-50 pb-28">
      <Header title="Vista ejecutiva" />
      <CoordinatorNav />

      <main className="max-w-5xl mx-auto p-4 space-y-6">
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
              Del {fmtDay(view.periodo.desde)} al {fmtDay(view.periodo.hasta)} · {view.periodo.dias} {view.periodo.dias === 1 ? 'día' : 'días'} · hora de Argentina
            </p>

            <Section title="Demanda asistencial">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <Kpi label="Pacientes únicos" value={nf.format(view.pacientes.unicos.total)}>
                  <Split value={view.pacientes.unicos} />
                </Kpi>
                <Kpi label="Pacientes-día" value={nf.format(view.pacientes.pacientesDia.total)}>
                  <Split value={view.pacientes.pacientesDia} />
                </Kpi>
                <Kpi label="Prestaciones (kinesio respiratoria y motora)" value={nf.format(view.prestaciones.total)}>
                  <div className="text-xs text-gray-500 mt-1">
                    Respiratoria <span className="font-semibold text-gray-700">{nf.format(view.prestaciones.ktr.total)}</span> · motora{' '}
                    <span className="font-semibold text-gray-700">{nf.format(view.prestaciones.ktm.total)}</span>
                  </div>
                  <div className="text-xs text-gray-500">
                    UCI {nf.format(view.prestaciones.porSector.uci.ktr + view.prestaciones.porSector.uci.ktm)} / sala{' '}
                    {nf.format(view.prestaciones.porSector.sala.ktr + view.prestaciones.porSector.sala.ktm)}
                  </div>
                </Kpi>
                <Kpi
                  label="Prestaciones por paciente-día"
                  value={view.pacientes.pacientesDia.total > 0 ? n1.format(view.prestaciones.total / view.pacientes.pacientesDia.total) : 'No calculable'}
                >
                  <div className="text-xs text-gray-500 mt-1">
                    {nf.format(view.prestaciones.total)} de {nf.format(view.pacientes.pacientesDia.total)}
                  </div>
                </Kpi>
              </div>
            </Section>

            <Section title="Pacientes-día por soporte" hint="Cada día se cuenta en el soporte que tuvo vigente; si cambió de soporte ese día, cuenta en ambos.">
              <Card className="!p-4">
                {totalSupportDays === 0 ? (
                  <p className="text-sm text-amber-700 font-semibold">No calculable · no hay episodios de soporte vigentes en el período.</p>
                ) : (
                  <>
                    <div className="flex h-6 rounded-lg overflow-hidden bg-gray-100" role="img" aria-label="Pacientes-día por soporte">
                      {supportRows.map((f) =>
                        f.pacientesDia.total > 0 ? (
                          <div key={f.support} style={{ width: `${(f.pacientesDia.total / totalSupportDays) * 100}%`, background: supportColor(f.support) }} title={`${supportLabel(f.support)}: ${f.pacientesDia.total}`} />
                        ) : null
                      )}
                    </div>
                    <table className="w-full text-sm mt-3">
                      <thead>
                        <tr className="text-xs text-gray-500 text-left">
                          <th className="font-medium py-1">Soporte</th>
                          <th className="font-medium py-1 text-right">Pacientes-día</th>
                          <th className="font-medium py-1 text-right">% de los pacientes-día</th>
                          <th className="font-medium py-1 text-right">UCI</th>
                          <th className="font-medium py-1 text-right">Sala</th>
                          <th className="font-medium py-1 text-right">Pacientes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {supportRows.map((f) => (
                          <tr key={f.support} className="border-t border-gray-100">
                            <td className="py-1.5">
                              <span className="inline-block w-2.5 h-2.5 rounded-sm mr-2 align-middle" style={{ background: supportColor(f.support) }} />
                              {supportLabel(f.support)}
                            </td>
                            <td className="py-1.5 text-right font-semibold">{nf.format(f.pacientesDia.total)}</td>
                            <td className="py-1.5 text-right text-gray-600">
                              {view.pacientes.pacientesDia.total > 0 ? `${n1.format((f.pacientesDia.total / view.pacientes.pacientesDia.total) * 100)} %` : '—'}
                              <span className="text-xs text-gray-400"> ({nf.format(f.pacientesDia.total)} de {nf.format(view.pacientes.pacientesDia.total)})</span>
                            </td>
                            <td className="py-1.5 text-right text-gray-600">{nf.format(f.pacientesDia.uci)}</td>
                            <td className="py-1.5 text-right text-gray-600">{nf.format(f.pacientesDia.sala)}</td>
                            <td className="py-1.5 text-right text-gray-600">{nf.format(f.pacientes)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {view.soportes.diasConMasDeUnSoporte > 0 && (
                      <p className="text-xs text-gray-500 mt-2">
                        {nf.format(view.soportes.diasConMasDeUnSoporte)} pacientes-día tuvieron más de un soporte el mismo día; por eso la suma de soportes puede superar el total.
                      </p>
                    )}
                  </>
                )}
              </Card>
            </Section>

            <Section title="Episodios y transiciones entre soportes" hint="Un episodio es un tramo continuo con el mismo soporte. Solo se cuentan cambios que están registrados.">
              <Card className="!p-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-3">
                  <div>
                    <div className="text-xs text-gray-500">Episodios vigentes en el período</div>
                    <div className="text-2xl font-bold">{nf.format(view.episodios.totalVigentes)}</div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-500">Episodios iniciados en el período</div>
                    <div className="text-2xl font-bold">{nf.format(view.episodios.totalIniciados)}</div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-500">Transiciones entre soportes</div>
                    <div className="text-2xl font-bold">{nf.format(view.transiciones.total)}</div>
                    <div className="text-xs text-gray-500">{nf.format(view.transiciones.sinSoporteAnterior)} ingresos sin soporte anterior registrado</div>
                  </div>
                </div>
                {view.transiciones.lista.length === 0 ? (
                  <p className="text-sm text-gray-500">No hay transiciones registradas en el período.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {view.transiciones.lista.map((t) => (
                      <span key={`${t.from}>${t.to}`} className="inline-flex items-center gap-1.5 text-xs bg-gray-50 border border-gray-200 rounded-full px-2.5 py-1">
                        <span style={{ color: supportColor(t.from) }} className="font-semibold">{supportLabel(t.from)}</span>
                        <span className="text-gray-400">→</span>
                        <span style={{ color: supportColor(t.to) }} className="font-semibold">{supportLabel(t.to)}</span>
                        <span className="font-bold text-gray-900">{nf.format(t.n)}</span>
                      </span>
                    ))}
                  </div>
                )}
                {view.egresos.length > 0 && (
                  <p className="text-xs text-gray-500 mt-3">
                    Cierres de caso en el período: {view.egresos.map((e) => `${nf.format(e.n)} ${EXIT_REASON[e.reason] ?? e.reason}`).join(' · ')}.
                  </p>
                )}
              </Card>
            </Section>

            <Section
              title="Trayectoria de los pacientes en VMI"
              hint="Episodios de VMI vigentes en el período. Cada paso muestra lo que está registrado; lo que falta se muestra como falta, no se completa."
            >
              {view.trayectoriaVmi.episodios === 0 ? (
                <Card className="!p-4">
                  <p className="text-sm text-amber-700 font-semibold">No calculable · no hay episodios de VMI en el período.</p>
                </Card>
              ) : (
                <div className="flex flex-wrap items-stretch gap-2">
                  <Step n={1} title="Episodios de VMI" big={nf.format(view.trayectoriaVmi.episodios)} sub={`${nf.format(view.trayectoriaVmi.pacientes)} pacientes`} />
                  <Step n={2} title="Con PVE realizada" big={ofDen(view.trayectoriaVmi.pve.conPveRealizada)} sub={pct(view.trayectoriaVmi.pve.conPveRealizada)}>
                    <Row k="Solo contraindicada" v={view.trayectoriaVmi.pve.soloContraindicada} />
                    <Row k="Sin decisión registrada" v={view.trayectoriaVmi.pve.sinDecisionRegistrada} />
                    <Row k="Pruebas realizadas" v={view.trayectoriaVmi.pve.realizadas} />
                    <Row k="Exitosas / fallidas" v={`${view.trayectoriaVmi.pve.exitosas} / ${view.trayectoriaVmi.pve.fallidas}`} />
                  </Step>
                  <Step
                    n={3}
                    title="Con extubación registrada"
                    big={ofDen(view.trayectoriaVmi.extubacion.conExtubacionRegistrada)}
                    sub={pct(view.trayectoriaVmi.extubacion.conExtubacionRegistrada)}
                  >
                    <Row k="Programadas" v={view.trayectoriaVmi.extubacion.programadas} />
                    <Row k="Accidentales" v={view.trayectoriaVmi.extubacion.accidentales} />
                    {view.trayectoriaVmi.extubacion.sinClasificar > 0 && <Row k="Sin clasificar" v={view.trayectoriaVmi.extubacion.sinClasificar} />}
                    <Row k="Siguen en VMI" v={view.trayectoriaVmi.sinExtubacionRegistrada.continuanEnVmi} />
                    <Row k="Terminaron sin extubación registrada" v={view.trayectoriaVmi.sinExtubacionRegistrada.finalizaron} />
                  </Step>
                  <Step n={4} title="Soporte posterior a la extubación" big={nf.format(view.trayectoriaVmi.soportePosterior.reduce((a, s) => a + s.n, 0))} sub="extubaciones con seguimiento de soporte">
                    {view.trayectoriaVmi.soportePosterior.length === 0 ? (
                      <div>Sin extubaciones registradas</div>
                    ) : (
                      view.trayectoriaVmi.soportePosterior.map((s) => <Row key={s.support} k={supportLabel(s.support)} v={s.n} />)
                    )}
                  </Step>
                  <Step
                    n={5}
                    title="Reintubación a 48 h (extubaciones programadas)"
                    big={view.trayectoriaVmi.resultado48h.reintubacion.calculable ? ofDen(view.trayectoriaVmi.resultado48h.reintubacion) : 'No calculable'}
                    sub={view.trayectoriaVmi.resultado48h.reintubacion.calculable ? `reintubadas · ${pct(view.trayectoriaVmi.resultado48h.reintubacion)}` : 'ninguna con 48 h de seguimiento completo'}
                  >
                    <Row k="Sin reintubación" v={view.trayectoriaVmi.resultado48h.sinReintubacion} />
                    <Row k="Pendientes (menos de 48 h)" v={view.trayectoriaVmi.resultado48h.pendientes} />
                    {view.trayectoriaVmi.resultado48h.fallecidas > 0 && <Row k="Fallecidas antes de 48 h" v={view.trayectoriaVmi.resultado48h.fallecidas} />}
                    {view.trayectoriaVmi.resultado48h.derivadas > 0 && <Row k="Derivadas antes de 48 h" v={view.trayectoriaVmi.resultado48h.derivadas} />}
                  </Step>
                </div>
              )}
              {view.trayectoriaVmi.sinExtubacionRegistrada.finalizaron > 0 && (
                <p className="text-xs text-gray-500">
                  Episodios que terminaron sin extubación registrada, qué siguió:{' '}
                  {view.trayectoriaVmi.sinExtubacionRegistrada.soporteSiguiente.map((s) => `${supportLabel(s.support)} ${s.n}`).join(' · ')}.
                </p>
              )}
            </Section>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Section title="Movilización precoz" hint="Episodios de VMI cuya ventana de 72 h (pausada por contraindicaciones) ya se cumplió.">
                <Card className="!p-4">
                  {view.movilizacion.calculable ? (
                    <>
                      <div className="text-3xl font-bold text-gray-900">
                        {n1.format(view.movilizacion.percentage ?? 0)} % <span className="text-sm font-normal text-gray-500">({nf.format(view.movilizacion.aTiempo)} de {nf.format(view.movilizacion.elegibles)} elegibles, a tiempo)</span>
                      </div>
                      <div className="mt-2 space-y-0.5 text-sm text-gray-700">
                        <Row k="A tiempo" v={view.movilizacion.aTiempo} />
                        <Row k="Tardía" v={view.movilizacion.tardia} />
                        <Row k="Sin movilización registrada" v={view.movilizacion.sinMovilizacion} />
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-amber-700 font-semibold">No calculable · ningún episodio de VMI cumplió la ventana de 72 h.</p>
                  )}
                  <p className="text-xs text-gray-500 mt-2">
                    {nf.format(view.movilizacion.ventanaNoCumplida)} de {nf.format(view.movilizacion.episodiosVmi)} episodios de VMI todavía no cumplieron la ventana y no entran al cálculo.
                  </p>
                </Card>
              </Section>

              <Section title="Cobertura y completitud de registros" hint="Qué parte de lo que ocurrió quedó registrado.">
                <Card className="!p-4">
                  <RatioLine label="Pacientes-día con algún registro de seguimiento" r={view.cobertura.seguimiento.total} />
                  <RatioLine label="· en UCI" r={view.cobertura.seguimiento.uci} />
                  <RatioLine label="· en sala" r={view.cobertura.seguimiento.sala} />
                  {view.cobertura.seguimiento.otro.den > 0 && <RatioLine label="· en otro sector" r={view.cobertura.seguimiento.otro} />}
                  <RatioLine label="Días de VMI con una decisión de PVE" r={view.cobertura.pveDiariaEnVmi} />
                  <RatioLine label="Pacientes en VMI con peso ideal cargado" r={view.cobertura.pesoIdealEnVmi} />
                  <RatioLine label="Monitorizaciones de VMI con Vt/kg calculado" r={view.cobertura.vtPorKgCalculado} />
                  <CoverageBars days={view.cobertura.porDia} />
                </Card>
              </Section>
            </div>

            <Card className="!p-4 bg-gray-50">
              <h3 className="text-sm font-bold text-gray-800 mb-1">Cómo leer estos datos</h3>
              <ul className="text-xs text-gray-600 space-y-1 list-disc pl-4">
                <li>Todo sale de lo que el equipo registró en KineTrack; un dato ausente figura como ausente, nunca como cero estimado.</li>
                <li>Los sectores son los actuales de cada paciente: la base no guarda el historial de camas ni de sectores.</li>
                <li>La reintubación usa la misma regla que el indicador de calidad: 48 h desde la extubación programada. Las accidentales se muestran aparte.</li>
                <li>Un paciente-día es un día con un episodio de soporte vigente; no equivale a un día con atención.</li>
                <li>
                  Las prestaciones incluyen kinesioterapia respiratoria y motora, con la misma definición del panel de coordinación
                  {view.prestaciones.otrasNoIncluidas > 0 ? `; otras ${nf.format(view.prestaciones.otrasNoIncluidas)} (evaluaciones y progresiones) no se incluyen.` : '.'}
                </li>
              </ul>
            </Card>
          </>
        )}
      </main>
    </div>
  );
}
