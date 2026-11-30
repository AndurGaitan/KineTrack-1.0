import { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeftIcon, UsersIcon } from 'lucide-react';
interface HeaderProps {
  title: string;
  showBack?: boolean;
  showPatientList?: boolean;
  sectorId?: string;
  action?: ReactNode;
}
export function Header({
  title,
  showBack = false,
  showPatientList = false,
  sectorId,
  action
}: HeaderProps) {
  const navigate = useNavigate();
  return <header className="sticky top-0 z-10 app-bar safe-top">
      <div className="flex items-center justify-between gap-2 max-w-2xl mx-auto px-4 py-4">
        {/* El título cede lugar (parte en dos líneas) para que los botones nunca se salgan de la pantalla. */}
        <div className="flex items-center gap-3 min-w-0">
          {showBack && <button onClick={() => navigate(-1)} className="p-2 -ml-2 shrink-0 active:bg-gray-100 rounded-lg transition-colors" aria-label="Volver">
              <ArrowLeftIcon className="w-6 h-6" />
            </button>}
          <h1 className="text-xl font-bold text-gray-900 min-w-0 break-words leading-tight">{title}</h1>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {showPatientList && sectorId && <button onClick={() => navigate(`/sector/${sectorId}`)} className="flex items-center gap-2 px-3 min-[360px]:px-4 py-2 bg-blue-600 text-white rounded-lg font-medium active:bg-blue-700 transition-colors" aria-label="Pacientes">
              <UsersIcon className="w-5 h-5" />
              {/* En pantallas muy angostas queda solo el ícono. */}
              <span className="hidden min-[360px]:inline">Pacientes</span>
            </button>}
          {action && <div>{action}</div>}
        </div>
      </div>
    </header>;
}