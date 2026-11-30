import { FormEvent, useEffect, useState } from 'react';
import { Header } from '../components/ui/Header';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { SaveButton } from '../components/ui/SaveButton';
import { BottomSheet } from '../components/ui/BottomSheet';
import { InterconsultForm } from '../components/interconsults/InterconsultForm';
import { CardAction, InterconsultCard } from '../components/interconsults/InterconsultCard';
import { AttendSheet } from '../components/interconsults/AttendSheet';
import { useApp } from '../contexts/AppContext';
import { useInterconsults } from '../contexts/InterconsultsContext';
import * as interconsultsApi from '../api/interconsultsApi';
import { attempt } from '../utils/notify';
import { isOpen } from '../utils/interconsults';
import type { Interconsult, WardTeamMember } from '../types';

/** Quiénes cubren el piso: reciben el aviso de cada pedido nuevo. Lo define coordinación. */
function WardTeamCard() {
  const { refresh } = useInterconsults();
  const [team, setTeam] = useState<WardTeamMember[]>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    interconsultsApi
      .getWardTeam()
      .then(setTeam)
      .catch(() => setTeam(undefined));
  }, []);

  if (!team) return null;
  const selected = team.filter((m) => m.selected);

  const toggle = async (id: string) => {
    if (saving) return;
    setSaving(true);
    const next = team.filter((m) => (m.id === id ? !m.selected : m.selected)).map((m) => m.id);
    await attempt(
      async () => {
        setTeam(await interconsultsApi.setWardTeam(next));
        await refresh();
      },
      { success: 'Avisos actualizados', failure: 'No se pudo cambiar quién recibe los avisos' }
    );
    setSaving(false);
  };

  return (
    <details className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
      <summary className="cursor-pointer">
        <span className="text-sm font-bold text-gray-900">Quiénes reciben el aviso ({selected.length})</span>
        <span className="block text-xs text-gray-500">{selected.length > 0 ? selected.map((m) => m.name).join(', ') : 'Nadie todavía: elegí quiénes cubren el piso.'}</span>
      </summary>
      <ul className="divide-y divide-gray-100 mt-3">
        {team.map((member) => (
          <li key={member.id}>
            <label className="flex items-center gap-3 py-3 text-sm text-gray-900">
              <input type="checkbox" className="w-5 h-5" checked={member.selected} disabled={saving} onChange={() => void toggle(member.id)} />
              {member.name}
            </label>
          </li>
        ))}
      </ul>
    </details>
  );
}

function RejectSheet({ item, onClose }: { item: Interconsult; onClose: () => void }) {
  const { refresh } = useInterconsults();
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!reason.trim() || saving) return;
    setSaving(true);
    const ok = await attempt(
      async () => {
        try {
          await interconsultsApi.rejectInterconsult(item.id, reason.trim());
        } finally {
          await refresh();
        }
      },
      { success: 'Marcada como no corresponde', failure: 'No se pudo guardar' }
    );
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <BottomSheet title={`No corresponde · Hab ${item.bedLabel} ${item.patientName}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Input label="Motivo (lo ve quien cargó el pedido)" value={reason} maxLength={200} autoFocus onChange={(e) => setReason(e.target.value)} />
        <SaveButton fullWidth saving={saving} disabled={!reason.trim()}>
          Guardar
        </SaveButton>
      </form>
    </BottomSheet>
  );
}

export function InterconsultsPage() {
  const { user } = useApp();
  const { items, failed, refresh } = useInterconsults();
  const [attending, setAttending] = useState<Interconsult>();
  const [rejecting, setRejecting] = useState<Interconsult>();
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string>();
  const isCoordinator = user?.role === 'coordinador';

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const act = async (item: Interconsult, task: () => Promise<unknown>, success: string) => {
    setBusyId(item.id);
    await attempt(
      async () => {
        // Aun si falla (otra persona llegó antes), la lista tiene que mostrar cómo quedó.
        try {
          await task();
        } finally {
          await refresh();
        }
      },
      { success, detail: `Hab ${item.bedLabel} · ${item.patientName}`, failure: 'No se pudo actualizar el pedido' }
    );
    setBusyId(undefined);
  };

  const card = (item: Interconsult) => {
    const busy = busyId === item.id;
    return (
      <InterconsultCard key={item.id} item={item}>
        {isOpen(item) && (
          <>
            {item.status === 'pendiente' && (
              <CardAction primary disabled={busy} onClick={() => void act(item, () => interconsultsApi.takeInterconsult(item.id), 'La tomaste')}>
                Tomar
              </CardAction>
            )}
            <CardAction primary={item.status === 'tomada'} disabled={busy} onClick={() => setAttending(item)}>
              Atender
            </CardAction>
            {item.status === 'tomada' && (item.takenByMe || isCoordinator) && (
              <CardAction disabled={busy} onClick={() => void act(item, () => interconsultsApi.releaseInterconsult(item.id), 'Volvió a pendientes')}>
                Liberar
              </CardAction>
            )}
            <CardAction disabled={busy} onClick={() => setRejecting(item)}>
              No corresponde
            </CardAction>
            {item.status === 'pendiente' && (item.createdByMe || isCoordinator) && (
              <CardAction
                disabled={busy}
                onClick={() => {
                  if (window.confirm('¿Anular este pedido? Usalo solo si se cargó por error.'))
                    void act(item, () => interconsultsApi.cancelInterconsult(item.id), 'Pedido anulado');
                }}
              >
                Anular
              </CardAction>
            )}
          </>
        )}
      </InterconsultCard>
    );
  };

  // Primero lo que espera hace más tiempo.
  const oldestFirst = (list: Interconsult[]) => [...list].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const pending = oldestFirst(items?.filter((i) => i.status === 'pendiente') ?? []);
  const taken = oldestFirst(items?.filter((i) => i.status === 'tomada') ?? []);
  const closed = items?.filter((i) => !isOpen(i)) ?? [];

  return (
    <div className="min-h-screen bg-gray-50 pb-28">
      <Header title="Interconsultas" />
      <main className="max-w-2xl mx-auto p-4 space-y-4">
        {isCoordinator && (
          <>
            <Button type="button" fullWidth onClick={() => setCreating(true)}>
              Cargar pedido
            </Button>
            <WardTeamCard />
          </>
        )}

        {failed && <p className="text-sm text-red-600">No se pudo actualizar la lista.</p>}
        {!items && !failed && <p className="text-sm text-gray-500">Cargando...</p>}

        {items && (
          <>
            <h2 className="text-lg font-bold text-gray-900">Pendientes ({pending.length})</h2>
            {pending.length === 0 && <p className="text-sm text-gray-500">No hay pedidos pendientes.</p>}
            {pending.map(card)}

            {taken.length > 0 && (
              <>
                <h2 className="text-lg font-bold text-gray-900">Tomadas ({taken.length})</h2>
                {taken.map(card)}
              </>
            )}

            {closed.length > 0 && (
              <details>
                <summary className="text-sm font-semibold text-gray-700 cursor-pointer py-2">Resueltas en los últimos 7 días ({closed.length})</summary>
                <div className="space-y-3 mt-2">{closed.map(card)}</div>
              </details>
            )}
          </>
        )}
      </main>

      {creating && (
        <BottomSheet title="Cargar pedido" onClose={() => setCreating(false)}>
          <InterconsultForm onSent={() => setCreating(false)} />
        </BottomSheet>
      )}
      {attending && <AttendSheet item={attending} onClose={() => setAttending(undefined)} />}
      {rejecting && <RejectSheet item={rejecting} onClose={() => setRejecting(undefined)} />}
    </div>
  );
}
