import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../contexts/AppContext';
import { Header } from '../components/ui/Header';
import { Button } from '../components/ui/Button';
import { RecordDateField } from '../components/RecordDateField';
import { CollapsibleSection } from '../components/ui/Tooltip';
import { SwallowingHistory } from '../components/swallowing/SwallowingHistory';
import { useRecordTimestamp } from '../hooks/useRecordTimestamp';
import { useFormRetry } from '../hooks/useRetry';
import * as swallowingApi from '../api/swallowingApi';
import { dismissRetry, notifyError, notifySuccess, offerRetry } from '../utils/notify';
import {
  deferralLabels,
  finalizeProblem,
  itemDefs,
  praxiaRegionLabels,
  signLabels,
  signResults,
  swallowingEvolution,
  toleranceDefs,
  toleranceHidden,
  toleranceResults,
  type Tone,
} from '../utils/swallowing';
import type {
  Patient,
  SwallowingAssessment,
  SwallowingData,
  SwallowingDeferralCause,
  SwallowingItemKey,
  SwallowingPraxiaRegion,
  SwallowingToleranceKey,
  SwallowingToleranceResult,
  SwallowingToleranceSign,
} from '../types';

const toneClass: Record<Tone, string> = {
  ok: 'border-green-500 bg-green-50',
  warn: 'border-amber-500 bg-amber-50',
  na: 'border-gray-300 bg-gray-100 text-gray-600',
};
const idle = 'border-gray-200 bg-white active:bg-gray-50';
const on = 'border-blue-600 bg-blue-50';
const when = (iso: string) => new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const Card = ({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) => (
  <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 space-y-3">
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-base font-bold text-gray-900">{title}</h2>
      {action}
    </div>
    {children}
  </section>
);

const Pill = ({ active, tone, onClick, children }: { active: boolean; tone?: Tone; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" aria-pressed={active} onClick={onClick} className={`min-h-[44px] px-3 py-2 rounded-xl border-2 text-sm font-semibold text-gray-900 ${active ? (tone ? toneClass[tone] : on) : idle}`}>
    {children}
  </button>
);

export function SwallowingAssessmentPage() {
  const { patientId, assessmentId } = useParams<{ patientId: string; assessmentId?: string }>();
  const { patients, swallowingAssessment } = useApp();
  const patient = patients.find((p) => p.id === patientId);

  if (!patient || !swallowingAssessment) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header title="Deglución" showBack />
        <p className="text-gray-600 text-center p-6">{!patient ? 'Paciente no encontrado' : 'La evaluación de la deglución todavía no está habilitada. La activa el coordinador.'}</p>
      </div>
    );
  }
  return assessmentId ? <SavedView key={assessmentId} patient={patient} assessmentId={assessmentId} /> : <AssessmentForm key={patient.id} patient={patient} />;
}

/** Una evaluación guardada no se modifica: se muestra lo que quedó registrado. */
function SavedView({ patient, assessmentId }: { patient: Patient; assessmentId: string }) {
  const [saved, setSaved] = useState<SwallowingAssessment>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    swallowingApi
      .getSwallowingAssessment(assessmentId)
      .then((a) => alive && setSaved(a))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [assessmentId]);

  return (
    <div className="min-h-screen bg-gray-50">
      <Header title="Deglución" showBack />
      <main className="max-w-2xl mx-auto p-4 pb-24 space-y-4">
        <div className="text-lg font-bold text-gray-900">{patient.alias}</div>
        {failed && <p className="text-red-600">No se pudo cargar la evaluación.</p>}
        {!failed && !saved && <p className="text-gray-500">Cargando...</p>}
        {saved && saved.patientId !== patient.id && <p className="text-gray-600">Esta evaluación es de otro paciente.</p>}
        {saved && saved.patientId === patient.id && (
          <Card title={when(saved.assessedAt)}>
            {saved.evaluatedByName && <p className="text-sm text-gray-500">{saved.evaluatedByName}</p>}
            <p className="whitespace-pre-line rounded-xl bg-gray-50 p-3 text-sm text-gray-900">{saved.evolutionText || 'Sin texto de evolución.'}</p>
          </Card>
        )}
        <SwallowingHistory patientId={patient.id} exceptId={assessmentId} />
      </main>
    </div>
  );
}

function AssessmentForm({ patient }: { patient: Patient }) {
  const navigate = useNavigate();
  const recordedAt = useRecordTimestamp();
  const { formRef, retry } = useFormRetry();
  const [data, setData] = useState<SwallowingData>({});
  const [edited, setEdited] = useState<string>();
  const [open, setOpen] = useState<SwallowingItemKey | ''>('');
  const [saving, setSaving] = useState(false);

  const noFood = toleranceHidden(patient);
  const generated = useMemo(() => swallowingEvolution(data), [data]);
  const evolution = edited ?? generated;
  const problem = finalizeProblem(data);
  const items = data.items ?? {};
  const allConserved = itemDefs.every((d) => items[d.key] === d.options[0].value);

  const setItem = (key: SwallowingItemKey, value: string | undefined) =>
    setData((d) => {
      const nextItems = { ...d.items };
      if (value === undefined) delete nextItems[key];
      else nextItems[key] = value;
      // Las regiones solo valen si las praxias están alteradas.
      const keepRegions = key !== 'praxias' || value === 'alteradas';
      return { ...d, items: nextItems, ...(keepRegions ? {} : { praxiasRegions: undefined }) };
    });

  const toggleAll = () => {
    setOpen('');
    setData((d) => ({
      ...d,
      items: allConserved ? {} : Object.fromEntries(itemDefs.map((def) => [def.key, def.options[0].value])),
      praxiasRegions: undefined,
    }));
  };

  const setCondition = (conditions: 'suficientes' | 'insuficientes') =>
    setData((d) => (d.conditions === conditions ? { ...d, conditions: undefined, deferralCauses: undefined } : { ...d, conditions, ...(conditions === 'suficientes' ? { deferralCauses: undefined } : {}) }));
  const toggleCause = (cause: SwallowingDeferralCause) =>
    setData((d) => {
      const has = d.deferralCauses?.includes(cause);
      return { ...d, deferralCauses: has ? d.deferralCauses!.filter((c) => c !== cause) : [...(d.deferralCauses ?? []), cause] };
    });
  const toggleRegion = (region: SwallowingPraxiaRegion) =>
    setData((d) => {
      const has = d.praxiasRegions?.includes(region);
      return { ...d, praxiasRegions: has ? d.praxiasRegions!.filter((r) => r !== region) : [...(d.praxiasRegions ?? []), region] };
    });
  const setTolerance = (key: SwallowingToleranceKey, result: SwallowingToleranceResult) =>
    setData((d) => {
      const tolerance = { ...d.tolerance };
      if (tolerance[key]?.result === result) delete tolerance[key];
      else tolerance[key] = { result };
      return { ...d, tolerance };
    });
  const toggleSign = (key: SwallowingToleranceKey, sign: SwallowingToleranceSign) =>
    setData((d) => {
      const current = d.tolerance?.[key];
      if (!current) return d;
      const signs = current.signs?.includes(sign) ? current.signs.filter((s) => s !== sign) : [...(current.signs ?? []), sign];
      return { ...d, tolerance: { ...d.tolerance, [key]: { ...current, signs } } };
    });

  const save = async () => {
    if (saving || problem || recordedAt.isFuture) return;
    dismissRetry(retry);
    setSaving(true);
    try {
      await swallowingApi.createSwallowingAssessment(patient.id, { assessedAt: recordedAt.timestamp, data, evolutionText: evolution.trim() || undefined, finalize: true });
      notifySuccess('Deglución registrada', patient.alias);
      navigate(`/patient/${patient.id}`);
    } catch (err) {
      notifyError('No se pudo guardar la evaluación', err);
      offerRetry(retry);
      setSaving(false);
    }
  };

  const openDef = itemDefs.find((d) => d.key === open);

  return (
    <div className="min-h-screen bg-gray-50">
      <Header title="Deglución" showBack />
      <main className="max-w-2xl mx-auto p-4 pb-28 space-y-3">
        <div className="text-lg font-bold text-gray-900">{patient.alias}</div>

        <form
          ref={formRef}
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          className="space-y-3"
        >
          <Card title="Condiciones para evaluar">
            <div className="grid grid-cols-2 gap-2">
              <button type="button" aria-pressed={data.conditions === 'suficientes'} onClick={() => setCondition('suficientes')} className={`min-h-[52px] rounded-xl border-2 text-base font-semibold ${data.conditions === 'suficientes' ? on : idle}`}>
                Puedo evaluar
              </button>
              <button type="button" aria-pressed={data.conditions === 'insuficientes'} onClick={() => setCondition('insuficientes')} className={`min-h-[52px] rounded-xl border-2 text-base font-semibold ${data.conditions === 'insuficientes' ? on : idle}`}>
                Difiero
              </button>
            </div>
            {data.conditions === 'insuficientes' && (
              <div className="flex flex-wrap gap-2">
                {(Object.keys(deferralLabels) as SwallowingDeferralCause[]).map((cause) => (
                  <Pill key={cause} active={!!data.deferralCauses?.includes(cause)} tone="warn" onClick={() => toggleCause(cause)}>
                    {deferralLabels[cause]}
                  </Pill>
                ))}
              </div>
            )}
          </Card>

          {data.conditions === 'suficientes' && (
            <>
              <Card
                title="Sin alimentos"
                action={
                  <button type="button" onClick={toggleAll} className="min-h-[40px] px-3 rounded-xl border border-gray-300 text-sm font-semibold text-gray-900 active:bg-gray-50">
                    {allConserved ? 'Quitar' : 'Todo conservado'}
                  </button>
                }
              >
                <div className="grid grid-cols-2 gap-2">
                  {itemDefs.map((def) => {
                    const value = items[def.key];
                    const option = def.options.find((x) => x.value === value);
                    return (
                      <button
                        key={def.key}
                        type="button"
                        aria-expanded={open === def.key}
                        onClick={() => setOpen(open === def.key ? '' : def.key)}
                        className={`min-h-[56px] px-3 py-2 rounded-xl border-2 text-left ${option ? toneClass[option.tone] : idle} ${open === def.key ? 'ring-2 ring-blue-600' : ''}`}
                      >
                        <span className="block text-sm font-semibold text-gray-900 leading-tight">{def.label}</span>
                        {option && <span className="block text-xs text-gray-700 leading-tight mt-0.5">{option.label}</span>}
                      </button>
                    );
                  })}
                </div>

                {openDef && (
                  <div className="rounded-xl bg-gray-100 p-2 space-y-2">
                    <div className="flex flex-wrap gap-2">
                      {openDef.options.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => {
                            setItem(openDef.key, items[openDef.key] === option.value ? undefined : option.value);
                            setOpen('');
                          }}
                          className="min-h-[44px] px-3 rounded-xl border border-gray-300 bg-white text-sm font-semibold text-gray-900 active:bg-gray-50"
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                    {openDef.note && <p className="text-xs text-gray-600">{openDef.note}</p>}
                  </div>
                )}

                {items.praxias === 'alteradas' && (
                  <div className="space-y-2">
                    <div className="text-xs text-gray-600">¿Qué región? (opcional)</div>
                    <div className="flex flex-wrap gap-2">
                      {(Object.keys(praxiaRegionLabels) as SwallowingPraxiaRegion[]).map((region) => (
                        <Pill key={region} active={!!data.praxiasRegions?.includes(region)} tone="warn" onClick={() => toggleRegion(region)}>
                          {praxiaRegionLabels[region]}
                        </Pill>
                      ))}
                    </div>
                  </div>
                )}
              </Card>

              {!noFood && (
                <Card title="Con alimentos">
                  {toleranceDefs.map((def) => {
                    const current = data.tolerance?.[def.key];
                    return (
                      <div key={def.key} className="space-y-2">
                        <div className="text-sm font-semibold text-gray-900">{def.label}</div>
                        <div className="grid grid-cols-2 gap-2">
                          {toleranceResults.map((result) => (
                            <button
                              key={result.value}
                              type="button"
                              aria-pressed={current?.result === result.value}
                              onClick={() => setTolerance(def.key, result.value)}
                              className={`min-h-[48px] px-1 rounded-xl border-2 text-sm font-semibold text-gray-900 ${current?.result === result.value ? toneClass[result.tone] : idle}`}
                            >
                              {result.label}
                            </button>
                          ))}
                        </div>
                        {current && signResults.includes(current.result) && (
                          <div className="flex flex-wrap gap-2">
                            {(Object.keys(signLabels) as SwallowingToleranceSign[]).map((sign) => (
                              <Pill key={sign} active={!!current.signs?.includes(sign)} tone="warn" onClick={() => toggleSign(def.key, sign)}>
                                {signLabels[sign]}
                              </Pill>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </Card>
              )}
            </>
          )}

          <Button type="submit" fullWidth disabled={!!problem || saving || recordedAt.isFuture}>
            {saving ? 'Guardando...' : 'Guardar'}
          </Button>
          <p className="text-xs text-gray-500 text-center -mt-1">{problem ?? 'Lo que no toques queda como no evaluado.'}</p>

          <CollapsibleSection title="Fecha y texto de la evolución" defaultOpen={false}>
            <div className="space-y-3">
              <RecordDateField state={recordedAt} label="Fecha y hora de la evaluación" compact />
              <textarea
                value={evolution}
                rows={6}
                maxLength={4000}
                onChange={(e) => setEdited(e.target.value)}
                aria-label="Texto de la evolución"
                className="w-full rounded-xl border-2 border-gray-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
              {edited !== undefined && edited !== generated && (
                <button type="button" onClick={() => setEdited(undefined)} className="min-h-[40px] text-sm font-semibold text-gray-500 underline">
                  Volver al texto generado
                </button>
              )}
            </div>
          </CollapsibleSection>
        </form>

        <SwallowingHistory patientId={patient.id} />
      </main>
    </div>
  );
}
