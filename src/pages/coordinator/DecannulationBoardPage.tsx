import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Header } from '../../components/ui/Header';
import { Card } from '../../components/ui/Card';
import { CoordinatorNav } from '../../components/CoordinatorNav';
import * as dashboardApi from '../../api/dashboardApi';
import * as trachApi from '../../api/trachApi';
import { attempt } from '../../utils/notify';
import { elapsedText, hoursSince } from '../../domain/services/decannulation';
import type { DecannulationBoard, DecannulationBoardRow } from '../../types';

function stateText(row: DecannulationBoardRow, now: Date): { text: string; tone: string } {
  const since = row.since ? elapsedText(hoursSince(row.since, now)) : undefined;
  const altered = row.altered.length > 0 ? ` · alterado: ${row.altered.join(', ')}` : '';
  switch (row.state) {
    case 'sin-ocluir': {
      const base = row.onVentilator ? 'En VMI' : since ? `Sin ocluir · ${since} sin VMI` : 'Sin ocluir';
      return { text: `${base}${altered}`, tone: altered ? 'text-amber-800' : 'text-gray-700' };
    }
    case 'ocluido':
      return { text: `Ocluido hace ${since}${altered}`, tone: altered ? 'text-amber-800' : 'text-gray-700' };
    case 'tolero':
      return { text: `Toleró la oclusión · falta decanular (hace ${since})`, tone: 'text-gray-700' };
    case 'no-tolero':
      return { text: `No toleró${row.reason ? ` (${row.reason.toLowerCase()})` : ''} · hace ${since}`, tone: 'text-amber-800' };
    case 'decanulado':
      return { text: `Decanulado hace ${since}${row.confirmed ? ' · 48 h sin reposición ✓' : ''}`, tone: row.confirmed ? 'text-green-700' : 'text-gray-700' };
    case 'repuesta':
      return {
        text: `Vía aérea repuesta a las ${row.reinstatedAfterHours} h (${row.reinstatementType === 'intubacion' ? 'intubación' : 'recanulación'})`,
        tone: 'text-red-700',
      };
  }
}

/** Seguimiento de la decanulación: en qué punto está cada paciente y las 48 h por confirmar. */
export function DecannulationBoardPage() {
  const navigate = useNavigate();
  const [board, setBoard] = useState<DecannulationBoard>();
  const [error, setError] = useState<string>();
  const [busyId, setBusyId] = useState<string>();
  const now = new Date();

  const load = useCallback(async () => {
    try {
      setBoard(await dashboardApi.getDecannulationBoard());
      setError(undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const confirm = async (row: DecannulationBoardRow) => {
    setBusyId(row.patientId);
    await attempt(
      async () => {
        await trachApi.confirm48h(row.processId!);
        await load();
      },
      { success: '48 h confirmadas', detail: row.alias, failure: 'No se pudo confirmar' }
    );
    setBusyId(undefined);
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-28">
      <Header title="Decanulación" />
      <CoordinatorNav />
      <main className="max-w-2xl mx-auto p-4 space-y-4">
        {error && (
          <p className="text-sm text-red-600">
            {error}{' '}
            <button type="button" className="font-bold underline" onClick={() => void load()}>
              Reintentar
            </button>
          </p>
        )}
        {!board && !error && <p className="text-sm text-gray-500">Cargando...</p>}
        {board && (
          <>
            <div className="grid grid-cols-3 gap-2">
              {[
                [board.summary.inProcess, 'en proceso'],
                [board.summary.decannulated, `decanulados · ${board.summary.days} días`],
                [board.summary.reinstatedWithin48h, 'repuestas en 48 h'],
              ].map(([value, label]) => (
                <Card key={label} className="!p-3 text-center">
                  <div className="text-2xl font-bold text-gray-900">{value}</div>
                  <div className="text-xs text-gray-500">{label}</div>
                </Card>
              ))}
            </div>

            {board.rows.length === 0 ? (
              <p className="text-sm text-gray-500">No hay pacientes traqueostomizados ni decanulaciones recientes.</p>
            ) : (
              <Card className="!p-0 divide-y divide-gray-100">
                {board.rows.map((row) => {
                  const state = stateText(row, now);
                  return (
                    <div key={row.patientId} className="p-4">
                      <button type="button" className="w-full text-left" onClick={() => navigate(`/patient/${row.patientId}`)}>
                        <div className="flex justify-between gap-3 text-sm">
                          <span className="font-bold text-gray-900">{row.alias}</span>
                          <span className="text-gray-500 text-right">
                            {row.sectorName} {row.bedLabel}
                          </span>
                        </div>
                        <div className={`text-sm mt-0.5 ${state.tone}`}>
                          {state.text}
                          {row.pemax !== undefined && <span className="text-gray-500"> · Pemáx {row.pemax}</span>}
                        </div>
                      </button>
                      {row.needsConfirm && (
                        <button
                          type="button"
                          disabled={busyId === row.patientId}
                          className="mt-2 min-h-[40px] px-3 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-800 active:bg-gray-50 disabled:opacity-50"
                          onClick={() => void confirm(row)}
                        >
                          Confirmar 48 h sin reposición
                        </button>
                      )}
                    </div>
                  );
                })}
              </Card>
            )}
          </>
        )}
      </main>
    </div>
  );
}
