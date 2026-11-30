import { Navigate, useNavigate } from 'react-router-dom';
import { UserIcon } from 'lucide-react';
import { Header } from '../components/ui/Header';
import { Card } from '../components/ui/Card';
import { InterconsultForm } from '../components/interconsults/InterconsultForm';
import { CardAction, InterconsultCard } from '../components/interconsults/InterconsultCard';
import { useApp } from '../contexts/AppContext';
import { useInterconsults } from '../contexts/InterconsultsContext';
import * as interconsultsApi from '../api/interconsultsApi';
import { attempt } from '../utils/notify';
import { isOpen } from '../utils/interconsults';
import type { Interconsult } from '../types';

/** La única pantalla de enfermería: cargar un pedido y ver en qué quedó cada uno. */
export function NursingPage() {
  const navigate = useNavigate();
  const { user } = useApp();
  const { items, failed, refresh } = useInterconsults();

  if (user?.role !== 'enfermeria') return <Navigate to="/interconsultas" replace />;

  const cancel = (item: Interconsult) => {
    if (!window.confirm(`¿Anular el pedido de Hab ${item.bedLabel} ${item.patientName}?`)) return;
    void attempt(
      async () => {
        try {
          await interconsultsApi.cancelInterconsult(item.id);
        } finally {
          await refresh();
        }
      },
      { success: 'Pedido anulado', failure: 'No se pudo anular el pedido' }
    );
  };

  const open = items?.filter(isOpen) ?? [];
  const closed = items?.filter((i) => !isOpen(i)) ?? [];
  const card = (item: Interconsult) => (
    <InterconsultCard key={item.id} item={item}>
      {item.status === 'pendiente' && item.createdByMe && <CardAction onClick={() => cancel(item)}>Anular (cargado por error)</CardAction>}
    </InterconsultCard>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <Header
        title="Interconsultas"
        action={
          <button type="button" onClick={() => navigate('/profile')} className="p-2 rounded-lg active:bg-gray-100" aria-label="Mi perfil">
            <UserIcon className="w-6 h-6" />
          </button>
        }
      />
      <main className="max-w-2xl mx-auto p-4 pb-12 space-y-4">
        <Card className="!p-4">
          <InterconsultForm />
        </Card>

        <h2 className="text-lg font-bold text-gray-900">En curso{items ? ` (${open.length})` : ''}</h2>
        {failed && <p className="text-sm text-red-600">No se pudo actualizar la lista. Se reintenta sola.</p>}
        {!items && !failed && <p className="text-sm text-gray-500">Cargando...</p>}
        {items && open.length === 0 && <p className="text-sm text-gray-500">No hay pedidos en curso.</p>}
        {open.map(card)}

        {closed.length > 0 && (
          <details>
            <summary className="text-sm font-semibold text-gray-700 cursor-pointer py-2">Resueltos en los últimos 7 días ({closed.length})</summary>
            <div className="space-y-3 mt-2">{closed.map(card)}</div>
          </details>
        )}
      </main>
    </div>
  );
}
