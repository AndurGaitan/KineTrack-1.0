import { ReactNode, createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as interconsultsApi from '../api/interconsultsApi';
import { notifySuccess } from '../utils/notify';
import { useApp } from './AppContext';
import type { Interconsult } from '../types';

/** Cada cuánto se vuelve a consultar mientras la app está a la vista. */
const POLL_MS = 30 * 1000;

interface InterconsultsState {
  items: Interconsult[] | undefined;
  /** Quien cubre el piso recibe el aviso de cada pedido nuevo. */
  receivesAlerts: boolean;
  failed: boolean;
  refresh: () => Promise<void>;
}

const Context = createContext<InterconsultsState>({ items: undefined, receivesAlerts: false, failed: false, refresh: async () => {} });

export const useInterconsults = () => useContext(Context);

export function InterconsultsProvider({ children }: { children: ReactNode }) {
  const { user } = useApp();
  const navigate = useNavigate();
  const [items, setItems] = useState<Interconsult[]>();
  const [receivesAlerts, setReceivesAlerts] = useState(false);
  const [failed, setFailed] = useState(false);
  const seen = useRef<Set<string>>();
  // La sesión vigente: una respuesta que llega después de cerrar sesión se descarta.
  const session = useRef<string>();
  session.current = user?.id;

  const refresh = useCallback(async () => {
    const asked = session.current;
    if (!asked) return;
    try {
      const result = await interconsultsApi.listInterconsults();
      if (session.current !== asked) return;
      const pending = result.items.filter((i) => i.status === 'pendiente');
      const fresh = seen.current ? pending.filter((i) => !seen.current!.has(i.id)) : [];
      seen.current = new Set([...(seen.current ?? []), ...result.items.map((i) => i.id)]);
      setItems(result.items);
      setReceivesAlerts(result.receivesAlerts);
      setFailed(false);
      if (result.receivesAlerts && fresh.length > 0) {
        const detail = fresh.length === 1 ? `Hab ${fresh[0].bedLabel} · ${fresh[0].sectorName}` : `${fresh.length} pedidos nuevos`;
        notifySuccess('Nueva interconsulta', detail, { label: 'Ver', run: () => navigate('/interconsultas') });
      }
    } catch {
      if (session.current === asked) setFailed(true);
    }
  }, [navigate]);

  useEffect(() => {
    seen.current = undefined;
    setItems(undefined);
    setReceivesAlerts(false);
    setFailed(false);
    void refresh();
  }, [user?.id, refresh]);

  // Solo consultan en forma periódica quienes siguen los pedidos.
  const follows = !!user && (user.role !== 'kinesiologo' || receivesAlerts);
  useEffect(() => {
    if (!user) return;
    const check = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    document.addEventListener('visibilitychange', check);
    const timer = follows ? window.setInterval(check, POLL_MS) : undefined;
    return () => {
      document.removeEventListener('visibilitychange', check);
      window.clearInterval(timer);
    };
  }, [user, follows, refresh]);

  return <Context.Provider value={{ items, receivesAlerts, failed, refresh }}>{children}</Context.Provider>;
}
