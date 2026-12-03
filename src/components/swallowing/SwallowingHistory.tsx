import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CollapsibleSection } from '../ui/Tooltip';
import * as swallowingApi from '../../api/swallowingApi';
import { evaluationSummary } from '../../utils/swallowing';
import type { SwallowingAssessment } from '../../types';

const when = (iso: string) => new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Evaluaciones guardadas del paciente, solo de consulta: nunca completan el formulario nuevo. */
export function SwallowingHistory({ patientId, exceptId }: { patientId: string; exceptId?: string }) {
  const [items, setItems] = useState<SwallowingAssessment[]>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setItems(undefined);
    setFailed(false);
    swallowingApi
      .listSwallowingAssessments(patientId)
      .then((list) => alive && setItems(list.filter((a) => a.id !== exceptId && a.status === 'finalizada')))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [patientId, exceptId]);

  return (
    <CollapsibleSection title={`Evaluaciones anteriores${items ? ` (${items.length})` : ''}`} defaultOpen={false}>
      {failed && <p className="text-sm text-red-600">No se pudieron cargar las evaluaciones anteriores.</p>}
      {!failed && !items && <p className="text-sm text-gray-500">Cargando...</p>}
      {items?.length === 0 && <p className="text-sm text-gray-500">Este paciente no tiene evaluaciones de deglución.</p>}
      <ul className="divide-y divide-gray-100">
        {items?.slice(0, 20).map((a) => (
          <li key={a.id}>
            <Link to={`/patient/${patientId}/deglucion/${a.id}`} className="block py-2.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-semibold text-gray-900">{evaluationSummary(a)}</span>
                <span className="text-xs text-gray-500">{when(a.assessedAt)}</span>
              </div>
              {a.evaluatedByName && <div className="text-xs text-gray-500">{a.evaluatedByName}</div>}
            </Link>
          </li>
        ))}
      </ul>
    </CollapsibleSection>
  );
}
