import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BottomSheet } from '../ui/BottomSheet';
import { Button } from '../ui/Button';
import { ChoiceChips } from '../ChoiceChips';
import { useApp } from '../../contexts/AppContext';
import { useInterconsults } from '../../contexts/InterconsultsContext';
import * as interconsultsApi from '../../api/interconsultsApi';
import { notifyError, notifySuccess } from '../../utils/notify';
import { wardSupportOptions } from '../../utils/interconsults';
import type { Interconsult, SupportType } from '../../types';

/** Cierra un pedido como atendido: vincula al paciente de la cama, lo crea, o lo cierra sin seguimiento. */
export function AttendSheet({ item, onClose }: { item: Interconsult; onClose: () => void }) {
  const navigate = useNavigate();
  const { patients, addPatient, refreshPatients } = useApp();
  const { refresh } = useInterconsults();
  const [support, setSupport] = useState<SupportType | ''>('');
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);

  // Otra persona pudo cargar o cerrar pacientes desde que se abrió la app.
  useEffect(() => {
    let alive = true;
    void Promise.resolve(refreshPatients()).finally(() => alive && setChecking(false));
    return () => {
      alive = false;
    };
  }, []);

  const occupant = patients.find((p) => p.status === 'active' && p.bedId === item.bedId);

  const attend = async (patientId?: string) => {
    try {
      await interconsultsApi.attendInterconsult(item.id, patientId);
    } catch (error) {
      notifyError('No se pudo marcar como atendida', error);
      await refresh();
      return;
    }
    await refresh();
    notifySuccess('Interconsulta atendida', patientId ? 'Definí la frecuencia en la ficha' : item.patientName);
    onClose();
    if (patientId) navigate(`/patient/${patientId}`);
  };

  const run = async (task: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    await task();
    setBusy(false);
  };

  const createAndAttend = () =>
    run(async () => {
      if (!support) return;
      const created = await addPatient({
        alias: item.patientName,
        sectorId: item.sectorId,
        bedId: item.bedId,
        supportType: support,
        antecedentes: [],
      });
      // Si falla, el contexto ya avisó; si se creó pero no se pudo cerrar el pedido, al volver aparece para vincular.
      if (created) await attend(created.id);
    });

  return (
    <BottomSheet title={`Atender · Hab ${item.bedLabel} ${item.patientName}`} onClose={busy ? () => {} : onClose}>
      {checking ? (
        <p className="text-sm text-gray-500">Revisando la cama...</p>
      ) : (
        <div className="space-y-4">
          {occupant ? (
            <div className="space-y-3">
              <p className="text-sm text-gray-800">
                En KineTrack esa cama figura con <strong>{occupant.alias}</strong>.
              </p>
              <Button type="button" fullWidth disabled={busy} onClick={() => void run(() => attend(occupant.id))}>
                Es la misma persona: marcar atendida
              </Button>
              <Button type="button" variant="secondary" fullWidth disabled={busy} onClick={() => navigate(`/patient/${occupant.id}`)}>
                Es otra persona: ver esa ficha
              </Button>
              <p className="text-xs text-gray-500">Si ya dejó la cama, cerrá su caso y volvé a este pedido.</p>
            </div>
          ) : (
            <div className="space-y-3">
              <ChoiceChips<SupportType> label="Soporte actual del paciente" options={wardSupportOptions} value={support} onChange={setSupport} columns={2} />
              <Button type="button" fullWidth disabled={busy || !support} onClick={() => void createAndAttend()}>
                Crear paciente y marcar atendida
              </Button>
            </div>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(() => attend())}
            className="w-full rounded-xl border border-dashed border-gray-300 px-4 py-3 text-sm text-gray-700 disabled:opacity-50"
          >
            Atendida sin seguimiento (no crear paciente)
          </button>
        </div>
      )}
    </BottomSheet>
  );
}
