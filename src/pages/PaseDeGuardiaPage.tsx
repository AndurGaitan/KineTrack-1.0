import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useApp } from '../contexts/AppContext';
import { Header } from '../components/ui/Header';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { HandoffPeriodPicker } from '../components/HandoffPeriodPicker';
import { HandoffHistory } from '../components/HandoffHistory';
import * as prestacionesApi from '../api/prestacionesApi';
import * as mrcApi from '../api/mrcApi';
import * as trachApi from '../api/trachApi';
import * as airwayEventsApi from '../api/airwayEventsApi';
import * as gcsApi from '../api/gcsApi';
import * as cuffApi from '../api/cuffApi';
import * as handoffNotesApi from '../api/handoffNotesApi';
import { buildHandoffText } from '../domain/services/handoffText';
import { collectPatientActivity } from '../domain/services/handoffData';
import { useHandoffPeriod } from '../hooks/useHandoffPeriod';
import { useEditableHandoff } from '../hooks/useEditableHandoff';
import { copyText } from '../utils/clipboard';
import { AirwayEvent, CuffCheck, GcsAssessment, MrcAssessment, Prestacion, TrachOverview } from '../types';
import { CheckIcon, ClipboardCopyIcon } from 'lucide-react';
import { notifyError, notifySuccess } from '../utils/notify';

export function PaseDeGuardiaPage() {
  const { patientId } = useParams<{ patientId: string }>();
  const {
    user,
    patients,
    sectors,
    getActiveEpisode,
    getPatientEpisodes,
    getPatientVMIRecords,
    getPatientNIVRecords,
    getPatientHFNCRecords,
    getPatientTrachRecords,
    getPatientSVPeriods,
    getPatientOxygenRecords,
    getPatientPveDecisions, getPatientExtubationReadiness,
    getEpisodeMobilizationStart,
    getPatientMobilizationContraindications,
  } = useApp();

  const patient = patients.find((p) => p.id === patientId);
  const sector = patient ? sectors.find((s) => s.id === patient.sectorId) : undefined;

  const periodState = useHandoffPeriod();
  const { period, mineOnly } = periodState;

  const [prestaciones, setPrestaciones] = useState<Prestacion[]>([]);
  const [mrc, setMrc] = useState<MrcAssessment[]>([]);
  const [trachOverview, setTrachOverview] = useState<TrachOverview | null>(null);
  const [airwayEvents, setAirwayEvents] = useState<AirwayEvent[]>([]);
  const [gcs, setGcs] = useState<GcsAssessment[]>([]);
  const [cuffChecks, setCuffChecks] = useState<CuffCheck[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [historyKey, setHistoryKey] = useState(0);

  useEffect(() => {
    if (!patient) return;
    setLoading(true);
    setError(null);
    const from = period.from.toISOString();
    const to = period.to.toISOString();
    Promise.all([
      prestacionesApi.listPrestaciones({ patientId: patient.id, from, to }),
      mrcApi.listMrcAssessments(patient.id),
      patient.airwayType === 'traqueostomia' || patient.supportType === 'traqueostomia' ? trachApi.getTrachOverview([patient.id]) : Promise.resolve(undefined),
      airwayEventsApi.listAirwayEvents({ patientIds: [patient.id], from, to }),
      gcsApi.listGcsAssessments({ patientId: patient.id, from, to }),
      cuffApi.listCuffChecks({ patientId: patient.id, from, to }),
    ])
      .then(([prestacionesResult, mrcResult, trachResult, events, gcsResult, cuffResult]) => {
        setPrestaciones(prestacionesResult);
        setMrc(mrcResult);
        setTrachOverview(trachResult?.[patient.id] ?? null);
        setAirwayEvents(events);
        setGcs(gcsResult);
        setCuffChecks(cuffResult);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'No se pudo cargar la información del período'))
      .finally(() => setLoading(false));
  }, [patient?.id, period]);

  const activeEpisode = patient ? getActiveEpisode(patient.id) : undefined;

  const activity = useMemo(() => {
    if (!patient || !user) return undefined;
    return collectPatientActivity(
      patient,
      activeEpisode,
      {
        prestaciones,
        vmi: getPatientVMIRecords(patient.id),
        niv: getPatientNIVRecords(patient.id),
        hfnc: getPatientHFNCRecords(patient.id),
        trach: getPatientTrachRecords(patient.id),
        episodes: getPatientEpisodes(patient.id),
        mrc,
        gcs,
        cuffChecks,
        trachOverview,
        airwayEvents,
        svPeriods: getPatientSVPeriods(patient.id),
        oxygen: patient.supportType === 'conventional-oxygen' ? getPatientOxygenRecords(patient.id) : [],
        pveDecisions: getPatientPveDecisions(patient.id),
        extubationReadiness: getPatientExtubationReadiness(patient.id),
        mobilizationStart: getEpisodeMobilizationStart(activeEpisode?.id),
        mobilizationContraindications: getPatientMobilizationContraindications(patient.id),
      },
      { period, userId: user.id, mineOnly }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patient, user, activeEpisode, prestaciones, mrc, gcs, cuffChecks, trachOverview, airwayEvents, period, mineOnly, getPatientVMIRecords, getPatientNIVRecords, getPatientHFNCRecords, getPatientTrachRecords]);

  const generated = useMemo(() => {
    if (!patient) return '';
    return buildHandoffText({
      patient,
      sector,
      activeEpisode,
      latestSupportRecord: activity?.latestSupportRecord,
      prestaciones: activity?.prestaciones ?? [],
      periodPhrase: period.phrase,
      mrcAssessment: activity?.mrcAssessment,
      gcsAssessment: activity?.gcsAssessment,
      cuffCheck: activity?.cuffCheck,
      trach: activity?.trach,
      decannulation: activity?.decannulation,
      daysSinceNiv: activity?.daysSinceNiv,
      vmiOff: activity?.vmiOff,
      airwayEvents: activity?.airwayEvents,
      episodeChanges: activity?.episodeChanges,
      spontaneousVentilation: activity?.spontaneousVentilation,
      oxygenRecord: activity?.oxygenRecord,
      pveDecisions: activity?.pveDecisions,
      extubationReadiness: activity?.extubationReadiness,
      mobilization: activity?.mobilization,
    });
  }, [patient, sector, activeEpisode, activity, period]);

  const editor = useEditableHandoff(generated);

  const handleCopy = async () => {
    if (!patient) return;
    const finalText = editor.text;
    try {
      await copyText(finalText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      notifyError('No se pudo copiar automáticamente', 'Seleccioná el texto manualmente.');
      return;
    }
    try {
      await handoffNotesApi.createHandoffNote({
        kind: 'evolucion',
        patientId: patient.id,
        periodFrom: period.from.toISOString(),
        periodTo: period.to.toISOString(),
        text: finalText,
      });
      setHistoryKey((k) => k + 1);
      notifySuccess('Evolución copiada', 'Guardado en el historial');
    } catch {
      notifyError('Se copió, pero no se guardó en el historial');
    }
  };

  if (!patient) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-600">Paciente no encontrado</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header title="Evolución Kinésica" showBack />
      <main className="max-w-2xl mx-auto p-4 pb-24 space-y-6">
        <Card>
          <div className="text-sm text-gray-600 mb-1">Paciente</div>
          <div className="text-xl font-bold text-gray-900">{patient.alias}</div>
        </Card>

        <HandoffPeriodPicker state={periodState} />

        {loading && <p className="text-sm text-gray-500">Cargando datos del período...</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}

        {!loading && !activity && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
            <p className="text-sm text-amber-900">
              No hay monitorización, prestaciones ni otros datos cargados en este período — el texto generado va a tener solo el contexto del paciente.
            </p>
          </div>
        )}

        <Card>
          <h3 className="text-lg font-bold text-gray-900 mb-3">Texto generado</h3>
          {editor.stale && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-3 flex items-center justify-between gap-3">
              <p className="text-sm text-amber-900">Cambiaste el texto a mano y después cambió el período o el alcance. Tu texto se mantiene.</p>
              <button type="button" onClick={editor.regenerate} className="text-sm font-bold text-amber-900 underline flex-shrink-0">
                Regenerar (descarta mis cambios)
              </button>
            </div>
          )}
          <textarea
            value={editor.text}
            onChange={(e) => editor.onChange(e.target.value)}
            rows={12}
            className="w-full text-sm text-gray-900 bg-white border border-gray-200 rounded-xl p-4 resize-y mb-4 leading-relaxed"
          />

          <Button type="button" onClick={handleCopy} fullWidth disabled={!editor.text.trim()} className="flex items-center justify-center gap-2">
            {copied ? <CheckIcon className="w-5 h-5" /> : <ClipboardCopyIcon className="w-5 h-5" />}
            {copied ? 'Copiado' : 'Copiar evolución'}
          </Button>
        </Card>

        <HandoffHistory kind="evolucion" patientId={patient.id} refreshKey={historyKey} />
      </main>
    </div>
  );
}
