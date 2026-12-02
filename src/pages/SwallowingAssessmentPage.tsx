import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../contexts/AppContext';
import { Header } from '../components/ui/Header';
import { Button } from '../components/ui/Button';
import { ChoiceChips } from '../components/ChoiceChips';
import { MultiChoiceChips } from '../components/MultiChoiceChips';
import { RecordDateField } from '../components/RecordDateField';
import { CollapsibleSection } from '../components/ui/Tooltip';
import { FindingField, Item, NumberField, Panel, TextField } from '../components/swallowing/SwallowingParts';
import { SwallowingHistory } from '../components/swallowing/SwallowingHistory';
import { useRecordTimestamp } from '../hooks/useRecordTimestamp';
import * as swallowingApi from '../api/swallowingApi';
import * as airwayEventsApi from '../api/airwayEventsApi';
import { dismissRetry, notifyError, notifySuccess, offerRetry } from '../utils/notify';
import { useFormRetry } from '../hooks/useRetry';
import {
  PROTOCOL_LABEL,
  buildRecovered,
  consultOptions,
  deferralOptions,
  finalizeProblem,
  generalLimits,
  hasAnyContent,
  headControlOptions,
  motorHelp,
  motorRegions,
  motorStateLabels,
  outcomeLabels,
  protectionDomains,
  protectionItems,
  reasonOptions,
  recordedDomains,
  references,
  sensitivityHelp,
  sensitivityRegions,
  sensitivityStateLabels,
  swallowingEvolution,
  swallowingOutcome,
  yesNoNe,
} from '../utils/swallowing';
import type {
  AirwayEvent,
  Patient,
  SwallowingAssessment,
  SwallowingData,
  SwallowingMotorState,
  SwallowingSensitivityState,
  SwallowingYesNoNe,
} from '../types';

const STEPS = ['Preparación', 'Orofacial y sensibilidad', 'Vía aérea', 'Cierre'] as const;
const when = (iso: string) => new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const toOptions = <T extends string>(labels: Record<T, string>) => (Object.entries(labels) as [T, string][]).map(([value, label]) => ({ value, label }));

type Prep = NonNullable<SwallowingData['preparation']>;
type Closure = NonNullable<SwallowingData['closure']>;

/** Un campo vacío no se guarda: así "no evaluado" nunca se confunde con una respuesta. */
function clean<T extends object>(value: T): T | undefined {
  const entries = Object.entries(value).filter(([, v]) => v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0));
  return entries.length ? (Object.fromEntries(entries) as T) : undefined;
}

export function SwallowingAssessmentPage() {
  const { patientId, assessmentId } = useParams<{ patientId: string; assessmentId?: string }>();
  const { patients, swallowingAssessment } = useApp();
  const patient = patients.find((p) => p.id === patientId);

  if (!patient || !swallowingAssessment) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header title="Evaluación de la deglución" showBack />
        <p className="text-gray-600 text-center p-6">
          {!patient ? 'Paciente no encontrado' : 'La evaluación de la deglución todavía no está habilitada. La activa el coordinador.'}
        </p>
      </div>
    );
  }
  return <AssessmentLoader key={`${patient.id}-${assessmentId ?? 'new'}`} patient={patient} assessmentId={assessmentId} />;
}

/** Trae el borrador o la evaluación pedida (si la hay) antes de mostrar el formulario. */
function AssessmentLoader({ patient, assessmentId }: { patient: Patient; assessmentId?: string }) {
  const [loaded, setLoaded] = useState<SwallowingAssessment>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!assessmentId) return;
    let alive = true;
    swallowingApi
      .getSwallowingAssessment(assessmentId)
      .then((a) => alive && setLoaded(a))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [assessmentId]);

  if (assessmentId && failed) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header title="Evaluación de la deglución" showBack />
        <p className="text-red-600 text-center p-6">No se pudo cargar la evaluación.</p>
      </div>
    );
  }
  if (assessmentId && !loaded) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header title="Evaluación de la deglución" showBack />
        <p className="text-gray-500 text-center p-6">Cargando...</p>
      </div>
    );
  }
  if (loaded && loaded.patientId !== patient.id) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header title="Evaluación de la deglución" showBack />
        <p className="text-gray-600 text-center p-6">Esta evaluación es de otro paciente.</p>
      </div>
    );
  }
  return loaded?.status === 'finalizada' ? <FinalizedView patient={patient} assessment={loaded} /> : <AssessmentForm patient={patient} draft={loaded} />;
}

function Identity({ patient }: { patient: Patient }) {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
      <div className="text-xs text-gray-500">Paciente</div>
      <div className="text-lg font-bold text-gray-900">{patient.alias}</div>
      <div className="text-xs text-gray-500 mt-1">{PROTOCOL_LABEL}</div>
    </div>
  );
}

function Limits() {
  return (
    <CollapsibleSection title="Límites de esta evaluación" defaultOpen={false}>
      <ul className="list-disc pl-5 text-sm text-gray-700 space-y-1">
        {generalLimits.map((t) => (
          <li key={t}>{t}</li>
        ))}
        <li>Esta versión no incluye pruebas con bolos.</li>
      </ul>
      <details className="mt-3 text-xs text-gray-600">
        <summary className="cursor-pointer font-semibold text-blue-700">Referencias</summary>
        <ol className="mt-1 space-y-1">
          {references.map((r) => (
            <li key={r.n}>
              {r.n}. {r.text}
            </li>
          ))}
        </ol>
      </details>
    </CollapsibleSection>
  );
}

/** Una evaluación finalizada no se modifica: se muestra lo que quedó registrado. */
function FinalizedView({ patient, assessment }: { patient: Patient; assessment: SwallowingAssessment }) {
  const done = recordedDomains(assessment.data);
  return (
    <div className="min-h-screen bg-gray-50">
      <Header title="Evaluación de la deglución" showBack />
      <main className="max-w-2xl mx-auto p-4 pb-24 space-y-4">
        <Identity patient={patient} />
        <Panel title={assessment.outcome ? outcomeLabels[assessment.outcome] : 'Finalizada'} subtitle={`${when(assessment.assessedAt)}${assessment.evaluatedByName ? ` · ${assessment.evaluatedByName}` : ''}`}>
          <p className="text-sm text-gray-700">
            Dominios registrados: {done.recorded} de {done.total}. Una evaluación finalizada no se modifica: para corregirla, cargá una nueva.
          </p>
          {assessment.evolutionText && <p className="whitespace-pre-line rounded-xl bg-gray-50 p-3 text-sm text-gray-900">{assessment.evolutionText}</p>}
        </Panel>
        {assessment.recovered && assessment.recovered.length > 0 && <RecoveredList items={assessment.recovered} title="Datos de KineTrack al evaluar" />}
        <SwallowingHistory patientId={patient.id} exceptId={assessment.id} />
        <Limits />
      </main>
    </div>
  );
}

function RecoveredList({ items, title }: { items: NonNullable<SwallowingAssessment['recovered']>; title: string }) {
  return (
    <CollapsibleSection title={title} defaultOpen>
      <p className="text-xs text-gray-500 mb-2">Es solo una referencia, con su fecha y su fuente. No completa el formulario: lo que se registra es lo que se observa ahora.</p>
      <ul className="divide-y divide-gray-100">
        {items.map((r) => (
          <li key={r.key} className="py-2 flex items-baseline justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-gray-900">{r.label}</div>
              <div className="text-xs text-gray-500">
                {r.source}
                {r.at ? ` · ${when(r.at)}` : ''}
              </div>
            </div>
            <div className="text-sm font-semibold text-gray-900 text-right">{r.value}</div>
          </li>
        ))}
      </ul>
    </CollapsibleSection>
  );
}

function AssessmentForm({ patient, draft }: { patient: Patient; draft?: SwallowingAssessment }) {
  const navigate = useNavigate();
  const { getPatientEpisodes, getPatientVMIRecords, getPatientNIVRecords, getPatientHFNCRecords } = useApp();
  const recordedAt = useRecordTimestamp();
  const { formRef, retry } = useFormRetry();

  const [step, setStep] = useState(0);
  const [data, setData] = useState<SwallowingData>(draft?.data ?? {});
  // El texto guardado de un borrador solo cuenta como "editado a mano" si difiere del que se genera con sus datos:
  // si no, sigue acompañando lo que se registre.
  const [edited, setEdited] = useState<string | undefined>(() =>
    draft?.evolutionText && draft.evolutionText !== swallowingEvolution(draft.data, draft.assessedAt) ? draft.evolutionText : undefined,
  );
  const [openedAt] = useState(() => new Date().toISOString());
  const [assessmentId, setAssessmentId] = useState<string | undefined>(draft?.id);
  const [linkExtubation, setLinkExtubation] = useState(!!draft?.extubationEventId);
  const [airwayEvents, setAirwayEvents] = useState<AirwayEvent[]>([]);
  const [saving, setSaving] = useState<'draft' | 'final' | undefined>();
  const [lastSavedAt, setLastSavedAt] = useState<string | undefined>();

  useEffect(() => {
    let alive = true;
    airwayEventsApi
      .listAirwayEvents({ patientIds: [patient.id] })
      .then((events) => alive && setAirwayEvents(events))
      .catch(() => alive && setAirwayEvents([]));
    return () => {
      alive = false;
    };
  }, [patient.id]);

  const lastExtubation = useMemo(
    () => [...airwayEvents].filter((e) => e.type === 'extubacion').sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime())[0],
    [airwayEvents],
  );
  const recovered = useMemo(
    () =>
      buildRecovered(patient, {
        vmi: getPatientVMIRecords(patient.id),
        niv: getPatientNIVRecords(patient.id),
        hfnc: getPatientHFNCRecords(patient.id),
        episodes: getPatientEpisodes(patient.id),
        airwayEvents,
      }),
    [patient, airwayEvents, getPatientVMIRecords, getPatientNIVRecords, getPatientHFNCRecords, getPatientEpisodes],
  );

  const assessedAtForText = recordedAt.timestamp ?? draft?.assessedAt ?? openedAt;
  const generated = useMemo(() => swallowingEvolution(data, assessedAtForText), [data, assessedAtForText]);
  const evolution = edited ?? generated;

  const prep = data.preparation ?? {};
  const closure = data.closure ?? {};
  const done = recordedDomains(data);
  const problem = finalizeProblem(data);
  const outcome = swallowingOutcome(data);

  const setPrep = (patch: Partial<Prep>) => setData((d) => ({ ...d, preparation: clean({ ...d.preparation, ...patch }) }));
  const setClosure = (patch: Partial<Closure>) => setData((d) => ({ ...d, closure: clean({ ...d.closure, ...patch }) }));
  const setOrofacial = (patch: Partial<NonNullable<SwallowingData['orofacial']>>) => setData((d) => ({ ...d, orofacial: clean({ ...d.orofacial, ...patch }) }));

  const yn = (title: string, key: keyof Prep) => (
    <Item title={title}>
      <ChoiceChips<SwallowingYesNoNe>
        options={yesNoNe}
        value={prep[key] as SwallowingYesNoNe | undefined}
        allowClear
        columns={3}
        onChange={(v) => setPrep({ [key]: v === '' ? undefined : v } as Partial<Prep>)}
      />
    </Item>
  );

  const save = async (finalize: boolean) => {
    if (saving) return;
    if (finalize && problem) return notifyError('No se puede finalizar', new Error(problem));
    if (!finalize && !hasAnyContent(data)) return notifyError('No hay nada para guardar', new Error('Registrá algún dato antes de guardar el borrador'));
    if (recordedAt.isFuture) return notifyError('La fecha no puede ser futura');
    dismissRetry(retry);
    setSaving(finalize ? 'final' : 'draft');
    try {
      const payload = {
        assessedAt: recordedAt.timestamp,
        data,
        recovered,
        extubationEventId: linkExtubation && lastExtubation ? lastExtubation.id : undefined,
        evolutionText: evolution.trim() || undefined,
        finalize,
      };
      const saved = assessmentId ? await swallowingApi.updateSwallowingAssessment(assessmentId, payload) : await swallowingApi.createSwallowingAssessment(patient.id, payload);
      setAssessmentId(saved.id);
      if (finalize) {
        notifySuccess('Evaluación de deglución guardada', `${outcomeLabels[saved.outcome ?? outcome]} · ${patient.alias}`);
        navigate(`/patient/${patient.id}`);
      } else {
        setLastSavedAt(new Date().toISOString());
        notifySuccess('Borrador guardado', 'Podés seguir después desde "Evaluaciones anteriores"');
        setSaving(undefined);
      }
    } catch (err) {
      notifyError(finalize ? 'No se pudo guardar la evaluación' : 'No se pudo guardar el borrador', err);
      offerRetry(retry);
      setSaving(undefined);
    }
  };

  const discard = async () => {
    if (!assessmentId || saving) return;
    if (!window.confirm('¿Descartar este borrador? No se puede recuperar.')) return;
    try {
      await swallowingApi.deleteSwallowingDraft(assessmentId);
      navigate(`/patient/${patient.id}`);
    } catch (err) {
      notifyError('No se pudo descartar el borrador', err);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Header title="Evaluación de la deglución" showBack />

      <main className="max-w-2xl mx-auto p-4 pb-28 space-y-4">
        <Identity patient={patient} />

        <nav aria-label="Pasos" className="grid grid-cols-4 gap-1">
          {STEPS.map((name, i) => (
            <button
              key={name}
              type="button"
              onClick={() => setStep(i)}
              aria-current={step === i ? 'step' : undefined}
              className={`min-h-[48px] rounded-xl px-1 text-xs font-semibold leading-tight border-2 ${step === i ? 'border-blue-600 bg-blue-50 text-blue-900' : 'border-gray-200 bg-white text-gray-600'}`}
            >
              {i + 1}. {name}
            </button>
          ))}
        </nav>

        <RecoveredList items={recovered} title="Lo que KineTrack ya sabe de este paciente" />

        <form
          ref={formRef}
          onSubmit={(e) => {
            e.preventDefault();
            save(true);
          }}
          className="space-y-4"
        >
          {step === 0 && (
            <>
              <Panel title="Motivo y antecedentes" subtitle="Todo es opcional salvo decidir si las condiciones alcanzan para continuar.">
                <MultiChoiceChips label="Motivo de la evaluación" options={reasonOptions} value={prep.reasons ?? []} onChange={(reasons) => setPrep({ reasons })} />
                <TextField label="Detalle del motivo" value={prep.reasonNote} maxLength={300} rows={1} onChange={(reasonNote) => setPrep({ reasonNote })} />
                {yn('Disfagia previa', 'priorDysphagia')}
                {prep.priorDysphagia === 'si' && <TextField label="¿Cuál?" value={prep.priorDysphagiaNote} maxLength={300} rows={1} onChange={(priorDysphagiaNote) => setPrep({ priorDysphagiaNote })} />}
                <TextField label="Alimentación basal (antes de la internación)" value={prep.baselineFeeding} maxLength={300} rows={1} onChange={(baselineFeeding) => setPrep({ baselineFeeding })} />
                <TextField label="Vía de alimentación actual" value={prep.currentPlan} maxLength={300} rows={1} onChange={(currentPlan) => setPrep({ currentPlan })} />
                <TextField label="Síntomas referidos" value={prep.symptoms} maxLength={500} rows={2} onChange={(symptoms) => setPrep({ symptoms })} />
                <TextField label="Antecedentes neurológicos" value={prep.neuroHistory} maxLength={500} rows={2} onChange={(neuroHistory) => setPrep({ neuroHistory })} />
                <TextField label="Estudios previos de deglución" value={prep.priorStudies} maxLength={500} rows={1} onChange={(priorStudies) => setPrep({ priorStudies })} />
              </Panel>

              <Panel title="Estado actual" subtitle="Lo que se observa ahora. No se completa con lo que KineTrack tiene cargado.">
                {yn('Alerta y comprensión suficientes', 'alertComprehension')}
                <div className="grid grid-cols-3 gap-3">
                  <NumberField label="RASS" value={prep.rass} min={-5} max={4} onChange={(rass) => setPrep({ rass })} />
                  <NumberField label="FR" unit="rpm" value={prep.respiratoryRate} min={0} max={80} onChange={(respiratoryRate) => setPrep({ respiratoryRate })} />
                  <NumberField label="SpO₂" unit="%" value={prep.spo2} min={0} max={100} onChange={(spo2) => setPrep({ spo2 })} />
                </div>
                <TextField label="Soporte respiratorio en este momento" value={prep.supportNote} maxLength={300} rows={1} onChange={(supportNote) => setPrep({ supportNote })} />
                {yn('Estabilidad respiratoria', 'respiratoryStable')}
                {yn('Estabilidad hemodinámica', 'hemodynamicStable')}
                {yn('Postura funcional (sentado / semisentado)', 'uprightPosture')}
                <Item title="Control cefálico">
                  <ChoiceChips options={headControlOptions} value={prep.headControl} allowClear columns={2} onChange={(v) => setPrep({ headControl: v === '' ? undefined : v })} />
                </Item>
                {yn('Higiene oral realizada', 'oralHygiene')}
                {yn('Indicación registrada', 'indicationRecorded')}
                {yn('Recursos disponibles (aspiración, monitoreo)', 'resourcesAvailable')}
                <label className="flex items-start gap-3 rounded-xl border border-gray-200 p-3 text-sm text-gray-900">
                  <input type="checkbox" className="w-5 h-5 mt-0.5 flex-shrink-0" checked={prep.acuteDeterioration === true} onChange={(e) => setPrep({ acuteDeterioration: e.target.checked ? true : undefined })} />
                  Deterioro agudo en este momento
                </label>
              </Panel>

              <Panel title="¿Las condiciones clínicas alcanzan para continuar?">
                <ChoiceChips
                  options={[
                    { value: 'suficientes', label: 'Suficientes' },
                    { value: 'insuficientes', label: 'Insuficientes: se difiere' },
                  ]}
                  value={prep.conditions}
                  allowClear
                  columns={2}
                  onChange={(v) => setPrep({ conditions: v === '' ? undefined : v, ...(v !== 'insuficientes' ? { deferralCauses: undefined, deferralNote: undefined } : {}) })}
                />
                {prep.conditions === 'insuficientes' && (
                  <>
                    <MultiChoiceChips label="Causa" options={deferralOptions} value={prep.deferralCauses ?? []} onChange={(deferralCauses) => setPrep({ deferralCauses })} />
                    <TextField label="Detalle" value={prep.deferralNote} maxLength={300} rows={1} onChange={(deferralNote) => setPrep({ deferralNote })} />
                  </>
                )}
                <p className="text-xs text-gray-500">Esta decisión es suya. Aunque marque "insuficientes" puede seguir registrando lo que observe.</p>
              </Panel>
            </>
          )}

          {step === 1 && (
            <>
              <Panel title="Exploración orofacial" subtitle="Sin elegir = no evaluado. “No evaluable” es una respuesta: se intentó y no se pudo.">
                <TextField label="Inspección general" value={data.orofacial?.inspection} maxLength={500} rows={2} onChange={(inspection) => setOrofacial({ inspection })} />
                {motorRegions.map((region) => (
                  <FindingField<SwallowingMotorState>
                    key={region}
                    title={motorHelp[region].title}
                    help={motorHelp[region]}
                    states={toOptions(motorStateLabels)}
                    abnormal={['alterada']}
                    value={data.orofacial?.motor?.[region]}
                    onChange={(finding) => setOrofacial({ motor: clean({ ...data.orofacial?.motor, [region]: finding }) })}
                  />
                ))}
              </Panel>
              <Panel title="Sensibilidad" subtitle="Tacto superficial, con comparación bilateral. No permite inferir sensibilidad laríngea.">
                {sensitivityRegions.map((region) => (
                  <FindingField<SwallowingSensitivityState>
                    key={region}
                    title={sensitivityHelp[region].title}
                    help={sensitivityHelp[region]}
                    states={toOptions(sensitivityStateLabels)}
                    abnormal={['disminuida', 'ausente', 'alterada']}
                    value={data.orofacial?.sensitivity?.[region]}
                    onChange={(finding) => setOrofacial({ sensitivity: clean({ ...data.orofacial?.sensitivity, [region]: finding }) })}
                    columns={3}
                  />
                ))}
              </Panel>
            </>
          )}

          {step === 2 && (
            <Panel title="Protección de la vía aérea" subtitle="Sin bolos. La ausencia de signos no excluye aspiración silente.">
              {protectionDomains.map((domain) => {
                const item = protectionItems[domain];
                const current = (data.protection as Record<string, string | undefined> | undefined)?.[domain];
                return (
                  <Item key={domain} title={item.title} help={item.help}>
                    <ChoiceChips
                      options={item.options}
                      value={current}
                      allowClear
                      columns={item.options.length > 4 ? 3 : 2}
                      onChange={(v) => setData((d) => ({ ...d, protection: clean({ ...d.protection, [domain]: v === '' ? undefined : v }) as SwallowingData['protection'] }))}
                    />
                  </Item>
                );
              })}
              <TextField
                label="Observaciones (opcional)"
                value={data.protection?.note}
                maxLength={500}
                rows={2}
                onChange={(note) => setData((d) => ({ ...d, protection: clean({ ...d.protection, note }) as SwallowingData['protection'] }))}
              />
            </Panel>
          )}

          {step === 3 && (
            <>
              <Panel title="Cierre">
                <label className="flex items-start gap-3 rounded-xl border border-gray-200 p-3 text-sm text-gray-900">
                  <input
                    type="checkbox"
                    className="w-5 h-5 mt-0.5 flex-shrink-0"
                    checked={!!closure.interrupted}
                    onChange={(e) => setClosure({ interrupted: e.target.checked ? { reason: '' } : undefined })}
                  />
                  La evaluación se interrumpió
                </label>
                {closure.interrupted && (
                  <TextField label="Motivo de la interrupción" value={closure.interrupted.reason} maxLength={300} rows={1} onChange={(reason) => setClosure({ interrupted: { reason: reason ?? '' } })} />
                )}
                <TextField label="Qué se le comunicó al paciente / equipo" value={closure.communication} maxLength={500} rows={2} onChange={(communication) => setClosure({ communication })} />
                <Item title="Interconsulta">
                  <ChoiceChips options={consultOptions} value={closure.consult} allowClear columns={3} onChange={(v) => setClosure({ consult: v === '' ? undefined : v })} />
                </Item>
                {closure.consult && closure.consult !== 'no' && (
                  <TextField label="Con quién / detalle" value={closure.consultNote} maxLength={300} rows={1} onChange={(consultNote) => setClosure({ consultNote })} />
                )}
                <TextField label="Reevaluación" value={closure.reassessment} maxLength={300} rows={1} placeholder="Cuándo o ante qué cambio" onChange={(reassessment) => setClosure({ reassessment })} />
                <TextField label="Síntesis del profesional" value={closure.summary} maxLength={1000} rows={3} onChange={(summary) => setClosure({ summary })} />
              </Panel>

              {lastExtubation && (
                <label className="flex items-start gap-3 rounded-xl border border-gray-200 bg-white p-3 text-sm text-gray-900">
                  <input type="checkbox" className="w-5 h-5 mt-0.5 flex-shrink-0" checked={linkExtubation} onChange={(e) => setLinkExtubation(e.target.checked)} />
                  Vincular con la extubación del {when(lastExtubation.occurredAt)}
                </label>
              )}

              <Panel title="Evolución" subtitle="Se arma con lo registrado. Revisala: podés editarla antes de guardar.">
                <textarea
                  value={evolution}
                  rows={10}
                  maxLength={4000}
                  onChange={(e) => setEdited(e.target.value)}
                  className="w-full rounded-xl border-2 border-gray-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  aria-label="Texto de la evolución"
                />
                {edited !== undefined && edited !== generated && (
                  <Button type="button" variant="secondary" onClick={() => setEdited(undefined)}>
                    Volver al texto generado
                  </Button>
                )}
              </Panel>

              <RecordDateField state={recordedAt} label="Fecha y hora de la evaluación" compact />
              <Limits />
            </>
          )}

          <div className="text-xs text-gray-500" aria-live="polite">
            {done.recorded} de {done.total} dominios registrados · {outcomeLabels[outcome]}
            {lastSavedAt ? ` · borrador guardado ${when(lastSavedAt)}` : ''}
          </div>

          <div className="flex gap-3">
            {step > 0 && (
              <Button type="button" variant="secondary" onClick={() => setStep(step - 1)} fullWidth>
                Anterior
              </Button>
            )}
            {step < STEPS.length - 1 ? (
              <Button type="button" onClick={() => setStep(step + 1)} fullWidth>
                Siguiente
              </Button>
            ) : (
              <Button type="submit" disabled={!!problem || !!saving || recordedAt.isFuture} fullWidth>
                {saving === 'final' ? 'Guardando...' : 'Finalizar y guardar'}
              </Button>
            )}
          </div>
          {step === STEPS.length - 1 && problem && <p className="text-xs text-gray-500 -mt-2">Para finalizar: {problem.charAt(0).toLowerCase() + problem.slice(1)}.</p>}
          <div className="flex gap-3">
            <Button type="button" variant="secondary" disabled={!!saving} onClick={() => save(false)} fullWidth>
              {saving === 'draft' ? 'Guardando...' : 'Guardar borrador'}
            </Button>
            {assessmentId && (
              <Button type="button" variant="secondary" disabled={!!saving} onClick={discard} fullWidth>
                Descartar borrador
              </Button>
            )}
          </div>
        </form>

        <SwallowingHistory patientId={patient.id} exceptId={assessmentId} />
      </main>
    </div>
  );
}
