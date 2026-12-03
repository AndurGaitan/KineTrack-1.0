import { useNavigate } from 'react-router-dom';
import { useApp } from '../contexts/AppContext';
import { Card } from './ui/Card';
import { Button } from './ui/Button';
import { readinessApplies, readinessDate, readinessShortParts, recentReadiness, recentSuccessfulPve, unfavorable } from '../utils/extubationReadiness';
import type { Patient } from '../types';

/**
 * Aparece en la ficha después de una PVE exitosa (protocolo, sección 5.3) y
 * queda como resumen durante las 24 h siguientes a la evaluación.
 */
export function ExtubationReadinessCard({ patient }: { patient: Patient }) {
  const navigate = useNavigate();
  const { getActiveEpisode, getPatientPveDecisions, getPatientExtubationReadiness } = useApp();
  if (!readinessApplies(patient)) return null;

  const episodeId = getActiveEpisode(patient.id)?.id;
  const pve = recentSuccessfulPve(getPatientPveDecisions(patient.id), episodeId);
  const last = recentReadiness(getPatientExtubationReadiness(patient.id), episodeId);
  const pending = !!pve && (!last || new Date(last.assessedAt) < new Date(pve.timestamp));
  if (!pve && !last) return null;

  const open = () => navigate(`/patient/${patient.id}/aptitud-extubacion`);

  if (pending || !last) {
    return (
      <Card className="border-2 border-blue-200">
        <h2 className="text-lg font-bold text-gray-900">PVE exitosa</h2>
        <p className="text-sm text-gray-600 mb-3">{readinessDate(pve!.timestamp)}</p>
        <Button onClick={open} fullWidth>
          Evaluar aptitud para extubar
        </Button>
      </Card>
    );
  }

  const bad = unfavorable(last.data);
  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg font-bold text-gray-900">Aptitud para extubar</h2>
        <button type="button" onClick={open} className="text-sm font-semibold text-blue-700 underline min-h-[32px]">
          Ver o repetir
        </button>
      </div>
      <p className="text-xs text-gray-500">
        {readinessDate(last.assessedAt)}
        {last.evaluatedByName ? ` · ${last.evaluatedByName}` : ''}
      </p>
      <p className="text-sm text-gray-700 mt-2">{readinessShortParts(last.data).join(' · ')}</p>
      <p className={`mt-2 rounded-xl px-3 py-2 text-sm font-medium ${bad.length ? 'bg-amber-50 text-amber-900' : 'bg-green-50 text-green-900'}`}>
        {bad.length ? `Desfavorable: ${bad.join(' · ')}` : 'Ninguna variable desfavorable'}
      </p>
    </Card>
  );
}
