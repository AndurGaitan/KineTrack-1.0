import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Header } from '../../components/ui/Header';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { CoordinatorNav } from '../../components/CoordinatorNav';
import { ChoiceChips } from '../../components/ChoiceChips';
import { AdmissionSeverityCard } from '../../components/AdmissionSeverityCard';
import { useApp } from '../../contexts/AppContext';
import { hasBothScores, wasVentilated } from '../../utils/admissionSeverity';

const PAGE = 20;
const date = (iso: string) => new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Carga retrospectiva de APACHE II y SOFA: pacientes activos y con el caso cerrado, en una sola lista. */
export function AdmissionSeverityPage() {
  const navigate = useNavigate();
  const { patients, sectors, refreshPatients } = useApp();
  const [population, setPopulation] = useState<'vmi' | 'all'>('vmi');
  const [status, setStatus] = useState<'missing' | 'all'>('missing');
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(PAGE);

  useEffect(() => {
    refreshPatients();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const group = patients.filter((p) => population === 'all' || wasVentilated(p));
  const complete = group.filter(hasBothScores).length;
  const list = group
    .filter((p) => status === 'all' || !hasBothScores(p))
    .filter((p) => plain(p.alias).includes(plain(search.trim())))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const where = (patient: (typeof patients)[number]) => {
    if (patient.status === 'closed') return patient.closure?.date ? `Cerrado el ${date(patient.closure.date)}` : 'Caso cerrado';
    const sector = sectors.find((s) => s.id === patient.sectorId);
    return [sector?.name, patient.bedLabel ? `Cama ${patient.bedLabel}` : undefined].filter(Boolean).join(' · ');
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      <Header title="Gravedad al ingreso" showBack />
      <CoordinatorNav />

      <main className="max-w-2xl mx-auto p-4 space-y-4">
        <Card className="space-y-4">
          <div aria-live="polite">
            <div className="text-2xl font-bold text-gray-900">
              {complete} de {group.length}
            </div>
            <p className="text-sm text-gray-600">pacientes con APACHE II y SOFA cargados</p>
          </div>
          <ChoiceChips<'vmi' | 'all'>
            label="Pacientes"
            columns={2}
            options={[
              { value: 'vmi', label: 'Con VMI' },
              { value: 'all', label: 'Todos' },
            ]}
            value={population}
            onChange={(value) => {
              if (!value) return;
              setPopulation(value);
              setLimit(PAGE);
            }}
          />
          <ChoiceChips<'missing' | 'all'>
            label="Mostrar"
            columns={2}
            options={[
              { value: 'missing', label: 'Con datos faltantes' },
              { value: 'all', label: 'También completos' },
            ]}
            value={status}
            onChange={(value) => {
              if (!value) return;
              setStatus(value);
              setLimit(PAGE);
            }}
          />
          <Input
            label="Buscar por nombre"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setLimit(PAGE);
            }}
            autoComplete="off"
          />
          <p className="text-xs text-gray-500">
            Cargá el valor del ingreso informado por los médicos. Si no lo tenés, dejalo vacío.
          </p>
        </Card>

        {list.length === 0 && (
          <Card className="text-center py-8">
            <p className="text-gray-500">{search.trim() ? 'No hay pacientes con ese nombre en esta lista.' : status === 'missing' ? 'No hay datos pendientes en esta lista.' : 'No hay pacientes en esta lista.'}</p>
          </Card>
        )}

        {list.slice(0, limit).map((patient) => (
          <AdmissionSeverityCard
            key={patient.id}
            patient={patient}
            title={patient.alias}
            showHint={false}
            subtitle={
              <p className="text-xs text-gray-500">
                Ingreso {date(patient.createdAt)} · {where(patient)} ·{' '}
                <button type="button" onClick={() => navigate(`/patient/${patient.id}`)} className="font-semibold text-blue-700 underline">
                  Ver ficha
                </button>
              </p>
            }
          />
        ))}

        {list.length > limit && (
          <Button type="button" variant="secondary" fullWidth onClick={() => setLimit((n) => n + PAGE)}>
            Mostrar más ({list.length - limit})
          </Button>
        )}
      </main>
    </div>
  );
}
