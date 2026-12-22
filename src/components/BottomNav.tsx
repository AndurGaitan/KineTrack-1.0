import { useNavigate, useLocation } from 'react-router-dom';
import { BedDoubleIcon, BellIcon, CalendarDaysIcon, CalendarIcon, LayoutDashboardIcon } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useInterconsults } from '../contexts/InterconsultsContext';

const baseTabs = [
  { path: '/dashboard', label: 'Pacientes', icon: BedDoubleIcon },
  { path: '/coordinator/schedule', label: 'Cronograma', icon: CalendarIcon },
];

const coordinadorOnlyTabs = [
  { path: '/coordinator/calendarios', label: 'Calendarios', icon: CalendarDaysIcon },
  { path: '/coordinator/dashboard', label: 'Dashboard', icon: LayoutDashboardIcon },
];

/**
 * Fixed bottom tab bar. Every logged-in user gets Pacientes + Cronograma (this last one only from stage 2) —
 * team productivity/QI Dashboard is a coordinador-only management view, so
 * it's only added to the bar for that role (CoordinatorNav still covers the
 * Sectores/Protocolos/Usuarios admin cluster, reached from Dashboard).
 */
export function BottomNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, features } = useApp();
  // Etapa 1: sin Cronograma.
  const visibleBase = features.schedule ? baseTabs : baseTabs.filter((t) => t.path !== '/coordinator/schedule');
  // Interconsultas: para quienes cubren el piso y para coordinación, con la cantidad sin tomar.
  const { items, receivesAlerts } = useInterconsults();
  const pending = items?.filter((i) => i.status === 'pendiente').length ?? 0;
  const consults = user?.role === 'coordinador' || receivesAlerts ? [{ path: '/interconsultas', label: 'Interconsultas', icon: BellIcon }] : [];
  const [patientsTab, ...otherTabs] = visibleBase;
  const common = [patientsTab, ...consults, ...otherTabs];
  const tabs = user?.role === 'coordinador' ? [...common, ...coordinadorOnlyTabs] : common;

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-20 tab-bar safe-bottom">
      <div className={`max-w-2xl mx-auto grid`} style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        {tabs.map((tab) => {
          const isActive = location.pathname === tab.path;
          const Icon = tab.icon;
          return (
            <button
              key={tab.path}
              onClick={() => navigate(tab.path)}
              className={`flex flex-col items-center justify-center gap-1 py-3 transition-colors ${
                isActive ? 'text-blue-600' : 'text-gray-500'
              }`}
            >
              <span className="relative">
                <Icon className="w-6 h-6" />
                {tab.path === '/interconsultas' && pending > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[18px] rounded-full bg-red-600 px-1 text-[11px] font-bold leading-[18px] text-white">
                    {pending}
                    <span className="sr-only"> pendientes</span>
                  </span>
                )}
              </span>
              <span className="text-xs font-medium">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
