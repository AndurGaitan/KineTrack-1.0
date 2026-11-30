import { ReactNode } from 'react';
import { Card } from '../ui/Card';
import { requestTypeLabels, statusText, whenText } from '../../utils/interconsults';
import type { Interconsult, InterconsultStatus } from '../../types';

const tone: Record<InterconsultStatus, { border: string; text: string }> = {
  pendiente: { border: 'border-l-amber-500', text: 'text-amber-800' },
  tomada: { border: 'border-l-blue-600', text: 'text-blue-800' },
  atendida: { border: 'border-l-green-600', text: 'text-green-800' },
  'no-corresponde': { border: 'border-l-gray-400', text: 'text-gray-600' },
  anulada: { border: 'border-l-gray-300', text: 'text-gray-500' },
};

export function InterconsultCard({ item, children }: { item: Interconsult; children?: ReactNode }) {
  return (
    <Card className={`!p-4 border-l-4 ${tone[item.status].border}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-lg font-bold text-gray-900">
            Hab {item.bedLabel} · {item.patientName}
          </div>
          <div className="text-sm text-gray-600">{item.sectorName}</div>
        </div>
        <span className="rounded-lg bg-gray-100 px-2 py-1 text-xs font-bold text-gray-800 whitespace-nowrap">{requestTypeLabels[item.requestType]}</span>
      </div>
      {item.note && <p className="text-sm text-gray-800 mt-2">{item.note}</p>}
      <p className="text-xs text-gray-500 mt-2">
        Cargó {item.createdByName} · {whenText(item.createdAt)}
      </p>
      <p className={`text-sm font-semibold mt-1 ${tone[item.status].text}`}>{statusText(item)}</p>
      {children && <div className="flex flex-wrap gap-2 mt-3">{children}</div>}
    </Card>
  );
}

export function CardAction({ children, primary, disabled, onClick }: { children: ReactNode; primary?: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`min-h-[44px] rounded-xl px-4 text-sm font-semibold disabled:opacity-50 ${
        primary ? 'bg-blue-600 text-white active:bg-blue-700' : 'border border-gray-300 text-gray-700 active:bg-gray-50'
      }`}
    >
      {children}
    </button>
  );
}
