import { FormEvent, useEffect, useState } from 'react';
import { Input } from '../ui/Input';
import { SaveButton } from '../ui/SaveButton';
import { Button } from '../ui/Button';
import { ChoiceChips } from '../ChoiceChips';
import * as interconsultsApi from '../../api/interconsultsApi';
import { useInterconsults } from '../../contexts/InterconsultsContext';
import { useFormRetry } from '../../hooks/useRetry';
import { dismissRetry, notifyError, notifySuccess, offerRetry } from '../../utils/notify';
import { requestTypeOptions } from '../../utils/interconsults';
import type { InterconsultRequestType, InterconsultRoomSector } from '../../types';

/** Pedido de interconsulta: lo mínimo para avisar. Nada viene elegido de antemano. */
export function InterconsultForm({ onSent }: { onSent?: () => void }) {
  const { refresh } = useInterconsults();
  const [sectors, setSectors] = useState<InterconsultRoomSector[]>();
  const [roomsFailed, setRoomsFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [bedId, setBedId] = useState('');
  const [patientName, setPatientName] = useState('');
  const [requestType, setRequestType] = useState<InterconsultRequestType | ''>('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const { formRef, retry } = useFormRetry();

  useEffect(() => {
    let alive = true;
    setRoomsFailed(false);
    interconsultsApi
      .listRooms()
      .then((result) => alive && setSectors(result))
      .catch(() => alive && setRoomsFailed(true));
    return () => {
      alive = false;
    };
  }, [attempt]);

  const missing = [!bedId && 'habitación', !patientName.trim() && 'apellido', !requestType && 'qué se pide'].filter(Boolean);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (missing.length > 0 || saving || !requestType) return;
    dismissRetry(retry);
    setSaving(true);
    try {
      const saved = await interconsultsApi.createInterconsult({
        bedId,
        patientName: patientName.trim(),
        requestType,
        note: note.trim() || undefined,
      });
      notifySuccess('Pedido enviado', `Hab ${saved.bedLabel} · ${saved.patientName}`);
      setBedId('');
      setPatientName('');
      setRequestType('');
      setNote('');
      await refresh();
      onSent?.();
    } catch (error) {
      notifyError('No se pudo enviar el pedido', error);
      offerRetry(retry);
    } finally {
      setSaving(false);
    }
  };

  if (roomsFailed) {
    return (
      <div className="text-center space-y-3">
        <p className="text-red-600">No se pudieron cargar las habitaciones.</p>
        <Button type="button" variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
          Reintentar
        </Button>
      </div>
    );
  }
  if (!sectors) return <p className="text-sm text-gray-500">Cargando habitaciones...</p>;
  if (sectors.length === 0) return <p className="text-sm text-gray-600">No hay sectores de sala cargados. Avisá a coordinación.</p>;

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
      <label className="block">
        <span className="block text-sm font-medium text-gray-700 mb-2">Habitación y cama</span>
        <select
          value={bedId}
          onChange={(e) => setBedId(e.target.value)}
          className="w-full min-h-[56px] px-4 text-lg border-2 border-gray-300 rounded-xl focus:border-blue-600 focus:outline-none bg-white"
        >
          <option value="">Elegir...</option>
          {sectors.map((sector) => (
            <optgroup key={sector.id} label={sector.name}>
              {sector.beds.map((bed) => (
                <option key={bed.id} value={bed.id}>
                  Hab {bed.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <Input
        label="Apellido del paciente"
        value={patientName}
        maxLength={60}
        autoCapitalize="words"
        autoComplete="off"
        onChange={(e) => setPatientName(e.target.value)}
      />
      <ChoiceChips<InterconsultRequestType> label="Qué se pide" options={requestTypeOptions} value={requestType} onChange={setRequestType} columns={3} />
      <Input label="Observación (opcional)" value={note} maxLength={200} autoComplete="off" onChange={(e) => setNote(e.target.value)} />
      <SaveButton fullWidth saving={saving} disabled={missing.length > 0}>
        Enviar pedido
      </SaveButton>
      {missing.length > 0 && <p className="text-xs text-gray-500">Para enviar falta: {missing.join(', ')}.</p>}
    </form>
  );
}
