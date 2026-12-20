import { FormEvent, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../contexts/AppContext';
import { Header } from '../components/ui/Header';
import { Button } from '../components/ui/Button';
import { SaveButton } from '../components/ui/SaveButton';
import { Input } from '../components/ui/Input';
import { RecordDateField } from '../components/RecordDateField';
import { useRecordTimestamp } from '../hooks/useRecordTimestamp';
import { useFormRetry } from '../hooks/useRetry';
import * as cuffApi from '../api/cuffApi';
import { dismissRetry, notifyError, notifySuccess, offerRetry } from '../utils/notify';
import { CUFF_MAX, CUFF_MIN, cuffAppliesTo, cuffLevel, cuffSummary } from '../utils/cuff';
import type { CuffCheck, Patient } from '../types';

export function CuffCheckPage() {
  const { patientId } = useParams<{ patientId: string }>();
  const { patients } = useApp();
  const patient = patients.find((p) => p.id === patientId);

  if (!patient || !cuffAppliesTo(patient)) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header title="Control del manguito" showBack />
        <p className="text-gray-600 text-center p-6">{patient ? 'Este control es para pacientes con tubo orotraqueal o traqueostomía.' : 'Paciente no encontrado'}</p>
      </div>
    );
  }
  return <CuffForm key={patient.id} patient={patient} />;
}

/** '' si está vacío o no es un entero de 0 a 120. */
const toPressure = (text: string): number | undefined => {
  const n = Number(text);
  return text.trim() !== '' && Number.isInteger(n) && n >= 0 && n <= 120 ? n : undefined;
};

const when = (iso: string) => new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

function CuffForm({ patient }: { patient: Patient }) {
  const navigate = useNavigate();
  const recordedAt = useRecordTimestamp();
  const [measured, setMeasured] = useState('');
  const [adjusted, setAdjusted] = useState('');
  const [pilotOnly, setPilotOnly] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previous, setPrevious] = useState<CuffCheck[]>([]);
  const { formRef, retry } = useFormRetry();

  useEffect(() => {
    // El historial es de apoyo: si falla, igual se puede registrar.
    cuffApi.listCuffChecks({ patientId: patient.id }).then((list) => setPrevious(list.slice(0, 3))).catch(() => undefined);
  }, [patient.id]);

  const pressure = pilotOnly ? undefined : toPressure(measured);
  const level = pressure === undefined ? undefined : cuffLevel(pressure);
  const outOfRange = level === 'baja' || level === 'alta';
  const adjustedPressure = outOfRange ? toPressure(adjusted) : undefined;
  const invalid = !pilotOnly && ((measured !== '' && pressure === undefined) || (outOfRange && adjusted !== '' && adjustedPressure === undefined));
  const canSave = (pilotOnly || pressure !== undefined) && !invalid && !recordedAt.isFuture;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSave || saving) return;
    dismissRetry(retry);
    setSaving(true);
    try {
      const saved = await cuffApi.createCuffCheck({ patientId: patient.id, checkedAt: recordedAt.timestamp, pressure, adjustedPressure });
      notifySuccess('Control guardado', `${cuffSummary(saved)} · ${patient.alias}`);
      navigate(`/patient/${patient.id}`);
    } catch (err) {
      notifyError('No se pudo guardar el control del manguito', err);
      offerRetry(retry);
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Header title="Control del manguito" showBack />

      <main className="max-w-2xl mx-auto p-4 pb-24 space-y-4">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
          <div className="text-xs text-gray-500">Paciente</div>
          <div className="text-lg font-bold text-gray-900">{patient.alias}</div>
        </div>

        <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 space-y-4">
            {!pilotOnly && (
              <div>
                <Input label="Presión medida (cmH2O)" type="number" inputMode="numeric" min={0} max={120} value={measured} onChange={(e) => setMeasured(e.target.value)} />
                <p className={`text-sm mt-1 ${outOfRange ? 'text-amber-700 font-semibold' : 'text-gray-500'}`} aria-live="polite">
                  {level === 'baja' ? 'Baja' : level === 'alta' ? 'Alta' : level === 'en-rango' ? 'En rango' : 'Objetivo'} · {CUFF_MIN} a {CUFF_MAX} cmH2O
                </p>
              </div>
            )}
            {outOfRange && (
              <Input label="Se ajustó a (cmH2O, opcional)" type="number" inputMode="numeric" min={0} max={120} value={adjusted} onChange={(e) => setAdjusted(e.target.value)} />
            )}
            <label className="flex items-center gap-3 rounded-xl border border-gray-200 p-3 text-sm text-gray-900">
              <input type="checkbox" className="w-5 h-5 flex-shrink-0" checked={pilotOnly} onChange={(e) => setPilotOnly(e.target.checked)} />
              Control del balón testigo sin medición
            </label>
          </div>

          <RecordDateField state={recordedAt} label="Fecha y hora del control" compact />

          <div className="flex gap-3">
            <Button type="button" variant="secondary" onClick={() => navigate(-1)} fullWidth>
              Cancelar
            </Button>
            <SaveButton fullWidth saving={saving} disabled={!canSave}>
              Guardar
            </SaveButton>
          </div>
        </form>

        {previous.length > 0 && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
            <h2 className="text-sm font-bold text-gray-900 mb-2">Últimos controles</h2>
            <ul className="divide-y divide-gray-100">
              {previous.map((c) => (
                <li key={c.id} className="py-2 text-sm flex justify-between gap-3">
                  <span className="text-gray-900">{cuffSummary(c)}</span>
                  <span className="text-gray-500 text-right">
                    {when(c.checkedAt)}
                    {c.performedByName ? ` · ${c.performedByName}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </main>
    </div>
  );
}
