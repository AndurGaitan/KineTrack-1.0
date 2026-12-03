import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from '../ui/Card';
import * as swallowingApi from '../../api/swallowingApi';
import { evaluationSummary } from '../../utils/swallowing';
import type { SwallowingAssessment } from '../../types';

const when = (iso: string) => new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });

/** Tarjeta de la ficha: cuándo fue la última evaluación y un toque para hacer otra. */
export function SwallowingCard({ patientId }: { patientId: string }) {
  const navigate = useNavigate();
  const [last, setLast] = useState<SwallowingAssessment | null>();

  useEffect(() => {
    let alive = true;
    setLast(undefined);
    swallowingApi
      .listSwallowingAssessments(patientId)
      .then((list) => alive && setLast(list.find((a) => a.status === 'finalizada') ?? null))
      .catch(() => alive && setLast(null));
    return () => {
      alive = false;
    };
  }, [patientId]);

  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-gray-900">Deglución</h2>
          <button
            type="button"
            disabled={!last}
            onClick={() => last && navigate(`/patient/${patientId}/deglucion/${last.id}`)}
            className="text-sm text-gray-600 text-left disabled:no-underline underline"
          >
            {last === undefined ? 'Cargando...' : last ? `Última: ${when(last.assessedAt)} · ${evaluationSummary(last)}` : 'Sin evaluaciones'}
          </button>
        </div>
        <button
          type="button"
          onClick={() => navigate(`/patient/${patientId}/deglucion/new`)}
          className="min-h-[48px] px-5 rounded-xl bg-blue-600 text-white font-semibold active:bg-blue-700 flex-shrink-0"
        >
          Evaluar
        </button>
      </div>
    </Card>
  );
}
