import { FormEvent, ReactNode, useState } from 'react';
import { Card } from './ui/Card';
import { Input } from './ui/Input';
import { Button } from './ui/Button';
import { SaveButton } from './ui/SaveButton';
import { useApp } from '../contexts/AppContext';
import { useFormRetry } from '../hooks/useRetry';
import { dismissRetry, notifySuccess, offerRetry } from '../utils/notify';
import type { Patient } from '../types';

const scores = [
  { key: 'apacheII', label: 'APACHE II', max: 71 },
  { key: 'sofa', label: 'SOFA', max: 24 },
] as const;

type Draft = Record<(typeof scores)[number]['key'], string>;

/**
 * Puntajes al ingreso que informa el equipo médico: se transcriben, la app no los calcula.
 * Un campo vacío queda sin dato. Con algo cargado se muestra resumido.
 */
export function AdmissionSeverityCard({
  patient,
  title = 'Gravedad al ingreso',
  subtitle,
  showHint = true,
}: {
  patient: Patient;
  /** En la carga retrospectiva el título es el paciente. */
  title?: string;
  subtitle?: ReactNode;
  showHint?: boolean;
}) {
  const { setAdmissionSeverity } = useApp();
  const current = patient.admissionSeverity;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const { formRef, retry } = useFormRetry();

  const stored = (): Draft => ({ apacheII: current?.apacheII?.toString() ?? '', sofa: current?.sofa?.toString() ?? '' });
  const editing = draft !== null || !current;
  const values = draft ?? stored();
  const toNumber = (text: string) => (text === '' ? null : Number(text));
  const outOfRange = scores.filter((s) => Number(values[s.key]) > s.max);
  const changed = scores.some((s) => toNumber(values[s.key]) !== (current?.[s.key] ?? null));
  const canSave = changed && outOfRange.length === 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSave || saving) return;
    const input = { apacheII: toNumber(values.apacheII), sofa: toNumber(values.sofa) };
    dismissRetry(retry);
    setSaving(true);
    const ok = await setAdmissionSeverity(patient.id, input);
    setSaving(false);
    if (!ok) return offerRetry(retry);
    setDraft(null);
    const detail = scores.map((s) => `${s.label} ${input[s.key] ?? 'sin dato'}`).join(' · ');
    notifySuccess('Gravedad al ingreso guardada', `${detail} · ${patient.alias}`);
  };

  return (
    <Card>
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="min-w-0">
          <h3 className="text-lg font-bold text-gray-900 break-words">{title}</h3>
          {subtitle}
        </div>
        {!editing && (
          <button type="button" onClick={() => setDraft(stored())} className="text-sm font-semibold text-blue-700 py-1">
            Editar
          </button>
        )}
      </div>

      {editing ? (
        <form ref={formRef} onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            {scores.map((s) => (
              <Input
                key={s.key}
                label={`${s.label} (0-${s.max})`}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                maxLength={2}
                value={values[s.key]}
                error={outOfRange.includes(s) ? `Máximo ${s.max}` : undefined}
                onChange={(e) => setDraft({ ...values, [s.key]: e.target.value.replace(/\D/g, '') })}
              />
            ))}
          </div>
          {showHint && <p className="text-xs text-gray-500">Cargá el valor informado por los médicos. Si no lo tenés, dejalo vacío.</p>}
          <div className="flex gap-3">
            {current && (
              <Button type="button" variant="secondary" fullWidth onClick={() => setDraft(null)} disabled={saving}>
                Cancelar
              </Button>
            )}
            <SaveButton fullWidth saving={saving} disabled={!canSave}>
              Guardar
            </SaveButton>
          </div>
        </form>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3">
            {scores.map((s) => (
              <div key={s.key}>
                <dt className="text-xs text-gray-500">{s.label}</dt>
                <dd className={current?.[s.key] === undefined ? 'text-sm text-gray-500' : 'text-2xl font-bold text-gray-900'}>{current?.[s.key] ?? 'Sin dato'}</dd>
              </div>
            ))}
          </dl>
          {current && (
            <p className="mt-2 text-xs text-gray-500">
              Informado por el equipo médico · cargado {current.recordedByName ? `por ${current.recordedByName} ` : ''}el{' '}
              {new Date(current.recordedAt).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })}
            </p>
          )}
        </>
      )}
    </Card>
  );
}
