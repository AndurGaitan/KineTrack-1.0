import { FormEvent, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../contexts/AppContext';
import { Header } from '../components/ui/Header';
import { SaveButton } from '../components/ui/SaveButton';
import { RecordDateField } from '../components/RecordDateField';
import { useRecordTimestamp } from '../hooks/useRecordTimestamp';
import { useFormRetry } from '../hooks/useRetry';
import { dismissRetry, offerRetry } from '../utils/notify';
import {
  ReadinessTone,
  readinessApplies,
  readinessDate,
  readinessItems,
  readinessMissing,
  readinessShortParts,
  recentSuccessfulPve,
  unfavorable,
} from '../utils/extubationReadiness';
import type { ExtubationReadinessData, Patient } from '../types';

const selected: Record<ReadinessTone, string> = {
  ok: 'border-green-500 bg-green-50 text-green-900',
  warn: 'border-amber-500 bg-amber-50 text-amber-900',
  info: 'border-blue-500 bg-blue-50 text-blue-900',
};

const card = 'bg-white rounded-2xl shadow-sm border border-gray-100 p-4';

export function ExtubationReadinessPage() {
  const { patientId } = useParams<{ patientId: string }>();
  const { patients } = useApp();
  const patient = patients.find((p) => p.id === patientId);

  if (!patient || !readinessApplies(patient)) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header title="Aptitud para extubar" showBack />
        <p className="text-gray-600 text-center p-6">{patient ? 'Corresponde a pacientes en VMI con tubo orotraqueal.' : 'Paciente no encontrado'}</p>
      </div>
    );
  }
  return <ReadinessForm key={patient.id} patient={patient} />;
}

function ReadinessForm({ patient }: { patient: Patient }) {
  const navigate = useNavigate();
  const {
    getActiveEpisode,
    getPatientPveDecisions,
    getPatientVMIRecords,
    getPatientPrestaciones,
    getPatientExtubationReadiness,
    addExtubationReadiness,
    deleteExtubationReadiness,
  } = useApp();
  const recordedAt = useRecordTimestamp();
  const { formRef, retry } = useFormRetry();
  const [data, setData] = useState<Partial<ExtubationReadinessData>>({});
  const [pemax, setPemax] = useState('');
  const [showPemax, setShowPemax] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [saving, setSaving] = useState(false);

  const episode = getActiveEpisode(patient.id);
  const pve = recentSuccessfulPve(getPatientPveDecisions(patient.id), episode?.id);
  const history = getPatientExtubationReadiness(patient.id);

  // Datos ya cargados, solo como referencia: no completan ninguna respuesta.
  const sinceEpisode = (iso: string) => !episode || new Date(iso) >= new Date(episode.startAt);
  const newest = <T extends { timestamp: string }>(list: T[]) =>
    [...list].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())[0];
  const rass = newest(getPatientVMIRecords(patient.id).filter((r) => r.rass !== undefined && r.rass !== null && sinceEpisode(r.timestamp)));
  const ktr = newest(
    getPatientPrestaciones(patient.id).filter((p) => p.type === 'kinesioterapia-respiratoria' && !!p.secretionAmount && sinceEpisode(p.timestamp))
  );
  const hints: Partial<Record<string, string>> = {
    neurologico: rass ? `RASS ${rass.rass! > 0 ? '+' : ''}${rass.rass} · ${readinessDate(rass.timestamp)}` : undefined,
    aspiraciones: ktr
      ? `Secreciones: ${[ktr.secretionAmount, ktr.secretionCharacter].filter(Boolean).join(', ')} · ${readinessDate(ktr.timestamp)}`
      : undefined,
  };

  const pemaxValue = pemax === '' ? undefined : Number(pemax);
  const pemaxInvalid = pemaxValue !== undefined && (pemaxValue < 1 || pemaxValue > 300);
  const missing = readinessMissing(data);
  const bad = unfavorable(data);
  const canSave = missing.length === 0 && !pemaxInvalid && !recordedAt.isFuture;

  const pick = (key: string, value: string) =>
    setData((prev) => {
      const next = { ...prev, [key]: prev[key as keyof ExtubationReadinessData] === value ? undefined : value } as Partial<ExtubationReadinessData>;
      if (next.viaAerea !== 'con-riesgo') delete next.fuga;
      return next;
    });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSave || saving) return;
    dismissRetry(retry);
    setSaving(true);
    const ok = await addExtubationReadiness({
      patientId: patient.id,
      assessedAt: recordedAt.timestamp,
      data: { ...(data as ExtubationReadinessData), pemax: pemaxValue },
    });
    if (ok) {
      navigate(`/patient/${patient.id}`);
    } else {
      offerRetry(retry);
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Header title="Aptitud para extubar" showBack />

      <main className="max-w-2xl mx-auto p-4 pb-24 space-y-4">
        <div className={card}>
          <div className="text-lg font-bold text-gray-900">{patient.alias}</div>
          {pve ? (
            <div className="text-sm text-gray-600">
              PVE exitosa · {readinessDate(pve.timestamp)}
              {pve.durationMinutes ? ` · ${pve.durationMinutes} min` : ''}
            </div>
          ) : (
            <div className="text-sm text-amber-700">Sin PVE exitosa en las últimas 24 h.</div>
          )}
        </div>

        <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
          <div className={`${card} space-y-4`}>
            {readinessItems
              .filter((item) => item.key !== 'fuga' || data.viaAerea === 'con-riesgo')
              .map((item) => (
                <div key={item.key} role="group" aria-label={item.label}>
                  <div className="text-sm font-semibold text-gray-900">{item.label}</div>
                  {hints[item.key] && <div className="text-xs text-gray-500">{hints[item.key]}</div>}
                  {item.key === 'viaAerea' && <div className="text-xs text-gray-500">Riesgo: intubación difícil o traumática, tubo grande, prolongada o reintubación</div>}
                  <div className="grid grid-flow-col auto-cols-fr gap-1.5 mt-1.5">
                    {item.options.map((o) => (
                      <button
                        key={o.value}
                        type="button"
                        aria-pressed={data[item.key] === o.value}
                        onClick={() => pick(item.key, o.value)}
                        className={`min-h-[48px] px-0.5 border-2 rounded-xl font-medium leading-tight ${item.options.length > 3 ? 'text-[13px]' : 'text-sm'} ${
                          data[item.key] === o.value ? selected[o.tone] : 'border-gray-200 text-gray-800 active:bg-gray-50'
                        }`}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                  {item.key === 'fuga' && data.fuga === 'desfavorable' && (
                    <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">Considerar corticoides sistémicos antes de extubar.</p>
                  )}
                </div>
              ))}

            {showPemax ? (
              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-1.5" htmlFor="pemax">
                  PEmáx (cmH₂O)
                </label>
                <input
                  id="pemax"
                  inputMode="numeric"
                  value={pemax}
                  onChange={(e) => setPemax(e.target.value.replace(/\D/g, '').slice(0, 3))}
                  className="w-full min-h-[48px] px-3 text-base border-2 border-gray-300 rounded-xl focus:border-blue-600 focus:outline-none"
                />
                {pemaxInvalid && <p className="text-sm text-red-600 mt-1">Ingresá un valor entre 1 y 300.</p>}
              </div>
            ) : (
              <button type="button" onClick={() => setShowPemax(true)} className="text-sm font-medium text-blue-700 underline min-h-[32px]">
                Agregar PEmáx (opcional)
              </button>
            )}
          </div>

          {bad.length > 0 && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <p className="font-semibold">Desfavorable: {bad.join(' · ')}</p>
              <p className="mt-1">Una sola variable no contraindica la extubación. Con perfil de riesgo, consensuar con Medicina y Enfermería.</p>
            </div>
          )}

          <RecordDateField state={recordedAt} compact />

          <SaveButton fullWidth saving={saving} disabled={!canSave}>
            Guardar
          </SaveButton>
          {missing.length > 0 && <p className="text-center text-sm text-gray-500">Falta: {missing.join(', ')}</p>}
        </form>

        {history.length > 0 && (
          <div>
            <button type="button" onClick={() => setShowHistory((v) => !v)} aria-expanded={showHistory} className="text-sm font-semibold text-gray-700 min-h-[40px]">
              {showHistory ? '▾' : '▸'} Evaluaciones anteriores ({history.length})
            </button>
            {showHistory && (
              <div className="space-y-2">
                {history.map((r) => (
                  <div key={r.id} className={card}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="text-xs text-gray-500">
                        {readinessDate(r.assessedAt)}
                        {r.evaluatedByName ? ` · ${r.evaluatedByName}` : ''}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm('¿Quitar esta evaluación?')) void deleteExtubationReadiness(r.id);
                        }}
                        className="text-xs text-gray-600 underline min-h-[28px]"
                      >
                        Quitar
                      </button>
                    </div>
                    <p className="text-sm text-gray-800 mt-1">{readinessShortParts(r.data).join(' · ')}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
