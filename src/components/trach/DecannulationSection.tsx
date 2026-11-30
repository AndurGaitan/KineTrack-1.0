import { useEffect, useState } from 'react';
import { CollapsibleSection } from '../ui/Tooltip';
import * as trachApi from '../../api/trachApi';
import { useApp } from '../../contexts/AppContext';
import { useTrachData } from '../../hooks/useTrachData';
import { notifyError, notifySuccess } from '../../utils/notify';
import { toLocalDateTimeInputValue } from '../../utils/dateInput';
import {
  OCCLUSION_HOURS,
  PEMAX_REFERENCE,
  VMI_FREE_HOURS,
  decannulationView,
  elapsedText,
  headline,
  hoursSince,
  staleLabel,
  vmiOffSince,
} from '../../domain/services/decannulation';
import type { Patient, TrachCriteria, TrachCriterionKey } from '../../types';

const primary = 'w-full min-h-[56px] rounded-2xl bg-blue-600 text-white text-lg font-semibold active:bg-blue-700 disabled:opacity-50';
const option = 'min-h-[52px] rounded-2xl border border-gray-200 bg-white text-base font-semibold text-gray-900 active:bg-gray-50 disabled:opacity-50';
const chip = 'px-3 py-2 min-h-[40px] rounded-xl text-sm font-semibold border border-gray-200 bg-white text-gray-800 active:bg-gray-50 disabled:opacity-50';
const link = 'min-h-[36px] text-sm font-semibold text-gray-500 underline disabled:opacity-50';
/** Mismo ancho para todos los botones de criterio: no se parten y quedan alineados. */
const cell = 'w-16 min-[360px]:w-[72px] min-h-[44px] rounded-xl border text-[13px] min-[360px]:text-sm font-semibold text-gray-900 whitespace-nowrap disabled:opacity-60';

type Tone = 'good' | 'bad' | 'neutral';
const tones: Record<Tone, string> = { good: 'border-green-500 bg-green-50', bad: 'border-amber-500 bg-amber-50', neutral: 'border-blue-600 bg-blue-50' };

function RowLabel({ label, hint, warn, muted }: { label: string; hint?: string; warn?: string; muted?: boolean }) {
  return (
    <div className="min-w-[96px] flex-1 basis-0">
      <div className={muted ? 'text-sm text-gray-500' : 'text-sm font-semibold text-gray-900'}>{label}</div>
      {warn ? <div className="text-xs text-amber-800">{warn}</div> : hint ? <div className="text-xs text-gray-500">{hint}</div> : null}
    </div>
  );
}

/** En pantallas muy angostas los botones bajan a la línea siguiente en vez de apretarse. */
const row = 'flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5';

function Choice<T extends string>({
  label,
  hint,
  muted,
  stale,
  value,
  options,
  disabled,
  onPick,
}: {
  label: string;
  hint?: string;
  muted?: boolean;
  stale?: string;
  value: T | undefined;
  options: { value: T; label: string; tone: Tone }[];
  disabled: boolean;
  onPick: (value: T | null) => void;
}) {
  return (
    <div className={row}>
      <RowLabel label={label} muted={muted} hint={hint} warn={stale} />
      <div className="flex gap-1.5 ml-auto">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            aria-label={`${label}: ${o.label}`}
            disabled={disabled}
            onClick={() => onPick(value === o.value ? null : o.value)}
            className={`${cell} ${value === o.value ? tones[o.tone] : 'border-gray-200 bg-white'}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Big({ top, value, bottom }: { top: string; value: string; bottom?: string }) {
  return (
    <div className="text-center space-y-1">
      <div className="text-xs text-gray-500">{top}</div>
      <div className="text-4xl font-bold text-gray-900">{value}</div>
      {bottom && <div className="text-sm text-gray-500">{bottom}</div>}
    </div>
  );
}

const clock = (iso: string) => new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });

interface DecannulationSectionProps {
  patient: Patient;
  defaultOpen?: boolean;
  onChanged?: () => void | Promise<void>;
}

/** Decanulación en la ficha: cerrada muestra en qué punto está; abierta, el único paso que toca. */
export function DecannulationSection({ patient, defaultOpen = false, onChanged }: DecannulationSectionProps) {
  const { refreshPatient } = useApp();
  const { overview, loading, error, reload, setActiveProcess } = useTrachData(patient.id);
  const view = decannulationView(patient, overview);
  const { step, process, trial, last } = view;
  const criteria: TrachCriteria = process?.criteria ?? {};

  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Partial<Record<TrachCriterionKey, unknown>>>({});
  const [pemax, setPemax] = useState('');
  const [asking, setAsking] = useState<'no-tolero' | 'reponer' | 'inicio' | null>(null);
  const [startAt, setStartAt] = useState('');
  const [, setTick] = useState(0);
  const now = new Date();

  const savedPemax = criteria.pemax?.value;
  useEffect(() => setPemax(savedPemax === undefined ? '' : String(savedPemax)), [savedPemax]);
  useEffect(() => setAsking(null), [step]);
  // Los tiempos avanzan solos mientras la ficha está abierta.
  useEffect(() => {
    const timer = window.setInterval(() => setTick((t) => t + 1), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const refreshAll = async (airwayMayChange: boolean) => {
    if (airwayMayChange) await refreshPatient(patient.id);
    await reload();
    await onChanged?.();
  };

  const undo = async () => {
    setBusy(true);
    try {
      await trachApi.undoLastStep(patient.id);
      await refreshAll(true);
      notifySuccess('Último paso deshecho', patient.alias);
    } catch (err) {
      notifyError('No se pudo deshacer', err);
    } finally {
      setBusy(false);
    }
  };

  /** Un paso de la decanulación: guarda, actualiza y ofrece deshacer. */
  const act = async (task: () => Promise<unknown>, success: string, options: { airway?: boolean; detail?: string } = {}) => {
    if (busy) return;
    setBusy(true);
    try {
      await task();
      await refreshAll(!!options.airway);
      setAsking(null);
      notifySuccess(success, options.detail ?? patient.alias, { label: 'Deshacer', run: () => void undo() });
    } catch (err) {
      notifyError('No se pudo guardar', err);
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const mark = async <K extends TrachCriterionKey>(key: K, value: NonNullable<TrachCriteria[K]>['value'] | null) => {
    setPending((p) => ({ ...p, [key]: value }));
    try {
      setActiveProcess(await trachApi.setCriterion(patient.id, key, value));
      await onChanged?.();
    } catch (err) {
      notifyError('No se pudo guardar', err);
    } finally {
      setPending((p) => {
        const { [key]: _done, ...rest } = p;
        return rest;
      });
    }
  };

  const savePemax = () => {
    const value = pemax === '' ? null : Number(pemax);
    if (value === (savedPemax ?? null)) return;
    if (value !== null && (value < 1 || value > 300)) {
      notifyError('Pemáx fuera de rango', 'Cargá un valor entre 1 y 300 cmH₂O.');
      setPemax(savedPemax === undefined ? '' : String(savedPemax));
      return;
    }
    void mark('pemax', value);
  };

  /** El valor elegido se ve al instante, mientras se guarda. */
  const shown = <K extends TrachCriterionKey>(key: K) =>
    (key in pending ? (pending[key] ?? undefined) : criteria[key]?.value) as NonNullable<TrachCriteria[K]>['value'] | undefined;
  const stale = (key: TrachCriterionKey) => {
    const label = staleLabel(criteria[key]?.at, now);
    return label && `Dato ${label}`;
  };

  const ventilated = patient.supportType === 'imv';
  const offSince = vmiOffSince(patient);
  const shortOfVmi = !!offSince && hoursSince(offSince, now) <= VMI_FREE_HOURS;
  const occludedHours = step === 'ocluido' ? hoursSince(trial!.startedAt, now) : 0;
  const complete = occludedHours >= OCCLUSION_HOURS;
  const canUndo = step !== 'antes' || !!trial || (!!last?.reinstatedAt && !process);
  const subtitle = loading && !overview ? 'Cargando...' : error && !overview ? 'No se pudo cargar' : headline(view, patient, now);

  return (
    <CollapsibleSection title="Decanulación" subtitle={subtitle} defaultOpen={defaultOpen}>
      {!overview ? (
        <button type="button" className={link} onClick={() => void reload()}>
          {error ? 'Reintentar' : 'Cargando...'}
        </button>
      ) : (
        <div className="space-y-3 -mx-2 min-[360px]:mx-0">
          {step === 'antes' && (
            <>
              {trial?.endedAt && (
                <p className="text-sm text-amber-800">
                  Última oclusión: no toleró{trial.resultNotes ? ` (${trial.resultNotes.toLowerCase()})` : ''} · {clock(trial.endedAt)}
                </p>
              )}
              {last?.reinstatedAt && !process && <p className="text-sm text-amber-800">Se repuso la cánula el {clock(last.reinstatedAt)}.</p>}

              <div className={row}>
                <RowLabel
                  label="Pemáx"
                  warn={stale('pemax') ?? (savedPemax !== undefined && savedPemax < PEMAX_REFERENCE ? `Bajo ${PEMAX_REFERENCE}: no excluye` : undefined)}
                  hint="cmH₂O"
                />
                <div className="flex gap-1.5 ml-auto">
                  <input
                    aria-label="Pemáx en centímetros de agua"
                    inputMode="numeric"
                    enterKeyHint="done"
                    placeholder="—"
                    value={pemax}
                    onChange={(e) => setPemax(e.target.value.replace(/\D/g, '').slice(0, 3))}
                    onBlur={savePemax}
                    onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                    className="w-[134px] min-[360px]:w-[150px] min-h-[44px] rounded-xl border border-gray-200 bg-white text-center text-base font-semibold text-gray-900"
                  />
                </div>
              </div>
              <Choice
                label="Secreciones"
                hint={'Aspiraciones cada 8 h'}
                stale={stale('secreciones')}
                value={shown('secreciones')}
                disabled={'secreciones' in pending}
                onPick={(v) => void mark('secreciones', v)}
                options={[
                  { value: 'hasta-2', label: '≤ 2', tone: 'good' },
                  { value: 'mas-de-2', label: '> 2', tone: 'bad' },
                ]}
              />
              {(
                [
                  ['permeabilidad', 'Permeabilidad'],
                  ['proteccion', 'Protección'],
                ] as const
              ).map(([key, label]) => (
                <Choice
                  key={key}
                  label={label}
                  stale={stale(key)}
                  value={shown(key)}
                  disabled={key in pending}
                  onPick={(v) => void mark(key, v)}
                  options={[
                    { value: 'bien', label: 'Bien', tone: 'good' },
                    { value: 'alterada', label: 'Alterada', tone: 'bad' },
                  ]}
                />
              ))}
              <Choice
                label="Azul"
                hint="Opcional"
                muted
                stale={stale('azul')}
                value={shown('azul')}
                disabled={'azul' in pending}
                onPick={(v) => void mark('azul', v)}
                options={[
                  { value: 'negativo', label: 'Negativo', tone: 'neutral' },
                  { value: 'positivo', label: 'Positivo', tone: 'bad' },
                ]}
              />

              {ventilated ? (
                <p className="text-sm text-gray-500 text-center pt-1">La oclusión se habilita al salir de la VMI.</p>
              ) : (
                <div className="pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    className={primary}
                    onClick={() => void act(() => trachApi.startPatientOcclusion(patient.id), 'Oclusión iniciada')}
                  >
                    Iniciar oclusión
                  </button>
                  <p className="text-center text-xs text-gray-500 mt-1.5">Con el balón desinflado</p>
                  {shortOfVmi && <p className="text-center text-xs text-amber-800 mt-0.5">Todavía no pasaron 48 h sin VMI</p>}
                </div>
              )}
            </>
          )}

          {step === 'ocluido' && (
            <>
              <Big
                top="Ocluido hace"
                value={elapsedText(occludedHours)}
                bottom={complete ? 'Cumplidas las 24 h' : `Faltan ${Math.ceil(OCCLUSION_HOURS - occludedHours)} h · desde ${clock(trial!.startedAt)}`}
              />
              {asking === 'no-tolero' ? (
                <div className="space-y-2">
                  <p className="text-center text-sm text-gray-600">¿Por qué? Tocá uno para cerrar.</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {['Respiratorio', 'Secreciones', 'Otro'].map((reason) => (
                      <button
                        key={reason}
                        type="button"
                        disabled={busy}
                        className={chip}
                        onClick={() => void act(() => trachApi.endOcclusionTrial(trial!.id, { result: 'no-tolerada', notes: reason }), 'Oclusión no tolerada')}
                      >
                        {reason}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className={complete ? 'grid grid-cols-2 gap-3' : 'grid'}>
                  {complete && (
                    <button type="button" disabled={busy} className={option} onClick={() => void act(() => trachApi.endOcclusionTrial(trial!.id, { result: 'tolerada' }), 'Oclusión tolerada')}>
                      Toleró
                    </button>
                  )}
                  <button type="button" disabled={busy} className={option} onClick={() => setAsking('no-tolero')}>
                    No toleró
                  </button>
                </div>
              )}
              {asking === 'inicio' ? (
                <div className="flex flex-wrap items-end gap-2">
                  <label className="flex-1 min-w-[190px] text-xs font-medium text-gray-600">
                    Inicio de la oclusión
                    <input
                      type="datetime-local"
                      value={startAt}
                      max={toLocalDateTimeInputValue(now)}
                      onChange={(e) => setStartAt(e.target.value)}
                      className="mt-1 w-full min-h-[44px] px-3 text-base border border-gray-300 rounded-xl bg-white"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={busy || !startAt}
                    className={chip}
                    onClick={() => void act(() => trachApi.correctOcclusionStart(trial!.id, new Date(startAt).toISOString()), 'Inicio corregido')}
                  >
                    Guardar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="w-full min-h-[36px] text-sm font-semibold text-blue-700"
                  onClick={() => {
                    setStartAt(toLocalDateTimeInputValue(new Date(trial!.startedAt)));
                    setAsking('inicio');
                  }}
                >
                  Corregir inicio
                </button>
              )}
            </>
          )}

          {step === 'tolero' && (
            <>
              <Big top="Oclusión de 24 h" value="Toleró ✓" />
              <div>
                <button
                  type="button"
                  disabled={busy}
                  className={primary}
                  onClick={() => void act(() => trachApi.endProcess(process!.id, { outcome: 'decanulado' }), 'Decanulación registrada', { airway: true })}
                >
                  Decanulado
                </button>
                <p className="text-center text-xs text-gray-500 mt-1.5">Con checklist y acuerdo del equipo, según protocolo</p>
              </div>
            </>
          )}

          {step === 'decanulado' && (
            <>
              <Big
                top="Decanulado hace"
                value={elapsedText(hoursSince(last!.endedAt!, now))}
                bottom={
                  last!.reinstatedAt
                    ? `Vía aérea repuesta (${last!.reinstatementType === 'intubacion' ? 'intubación' : 'recanulación'}) el ${clock(last!.reinstatedAt)}`
                    : undefined
                }
              />
              {!last!.reinstatedAt &&
                (asking === 'reponer' ? (
                  <div className="flex flex-wrap justify-center gap-2">
                    {(
                      [
                        ['recanulacion', 'Recanulación'],
                        ['intubacion', 'Intubación'],
                      ] as const
                    ).map(([type, label]) => (
                      <button
                        key={type}
                        type="button"
                        disabled={busy}
                        className={chip}
                        onClick={() =>
                          void act(() => trachApi.addReinstatement(last!.id, type), 'Reposición registrada', {
                            airway: true,
                            detail: type === 'intubacion' ? 'Actualizá la vía aérea y el soporte en la ficha.' : undefined,
                          })
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                ) : (
                  <button type="button" disabled={busy} className={`${option} w-full`} onClick={() => setAsking('reponer')}>
                    Hubo que reponer la vía aérea
                  </button>
                ))}
            </>
          )}

          {canUndo && (
            <div className="text-center">
              <button
                type="button"
                disabled={busy}
                className={link}
                onClick={() => {
                  if (window.confirm('¿Deshacer el último paso? Usalo solo si se cargó por error.')) void undo();
                }}
              >
                Deshacer último paso
              </button>
            </div>
          )}
        </div>
      )}
    </CollapsibleSection>
  );
}
