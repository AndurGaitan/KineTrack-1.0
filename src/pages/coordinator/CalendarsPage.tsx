import { ChangeEvent, FormEvent, MouseEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarDaysIcon, ChevronRightIcon, XIcon } from 'lucide-react';
import { Header } from '../../components/ui/Header';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import * as calendarsApi from '../../api/calendarsApi';
import type { CalendarSummary } from '../../api/calendarsApi';
import { notifyError, notifySuccess } from '../../utils/notify';

/**
 * Calendarios del Servicio: los diagramas de guardias y coberturas, tal como se arman, a mano para consultarlos.
 * Se suben como imagen o PDF; "Actualizar" reemplaza el archivo para que no queden versiones viejas.
 */

const ACCEPT = 'image/jpeg,image/png,application/pdf';

const fmtUpdated = (iso: string) =>
  new Intl.DateTimeFormat('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso));

/** Devuelve el archivo elegido, o null (avisando) si es demasiado grande. */
function pickFile(event: ChangeEvent<HTMLInputElement>): File | null {
  const file = event.target.files?.[0] ?? null;
  if (file && file.size > calendarsApi.MAX_CALENDAR_BYTES) {
    event.target.value = '';
    notifyError('El archivo es muy grande', 'El máximo es 5 MB. Probá con una captura de pantalla del diagrama.');
    return null;
  }
  return file;
}

export function CalendarsPage() {
  const [calendars, setCalendars] = useState<CalendarSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();

  const load = useCallback(
    () =>
      calendarsApi
        .listCalendars()
        .then((list) => {
          setCalendars(list);
          setError(null);
        })
        .catch((e) => setError(e instanceof Error ? e.message : 'No se pudieron cargar los calendarios')),
    []
  );

  useEffect(() => {
    void load();
  }, [load]);

  // El calendario abierto va en la dirección: así el botón "atrás" del teléfono lo cierra en vez de salir.
  const open = calendars?.find((c) => c.id === searchParams.get('ver')) ?? null;
  const close = () => {
    if (location.key === 'default') setSearchParams({}, { replace: true });
    else navigate(-1);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!file || !title.trim()) return;
    setSaving(true);
    try {
      await calendarsApi.createCalendar(title.trim(), file);
      notifySuccess('Calendario guardado');
      setAdding(false);
      setTitle('');
      setFile(null);
      await load();
    } catch (e) {
      notifyError('No se pudo guardar el calendario', e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      <Header title="Calendarios" />

      <main className="max-w-2xl mx-auto p-4 space-y-3">
        {error && <p className="text-sm text-red-600">{error}</p>}
        {calendars === null && !error && <p className="text-gray-500">Cargando...</p>}

        {calendars?.length === 0 && !adding && (
          <Card className="text-center py-10">
            <p className="text-gray-600">Todavía no hay calendarios cargados.</p>
          </Card>
        )}

        {calendars?.map((c) => (
          <button key={c.id} type="button" onClick={() => setSearchParams({ ver: c.id })} className="block w-full text-left">
            <Card>
              <div className="flex items-center gap-3">
                <CalendarDaysIcon className="w-8 h-8 shrink-0 text-blue-600" />
                <div className="min-w-0 flex-1">
                  <div className="text-lg font-bold text-gray-900 break-words">{c.title}</div>
                  <div className="text-sm text-gray-500">
                    Actualizado el {fmtUpdated(c.updatedAt)}
                    {c.mimeType === 'application/pdf' && ' · PDF'}
                  </div>
                </div>
                <ChevronRightIcon className="w-5 h-5 shrink-0 text-gray-400" />
              </div>
            </Card>
          </button>
        ))}

        {calendars !== null && !adding && (
          <Button fullWidth onClick={() => setAdding(true)}>
            Agregar calendario
          </Button>
        )}

        {adding && (
          <Card>
            <form onSubmit={save} className="space-y-3">
              <label className="block">
                <span className="text-sm font-semibold text-gray-700">Nombre</span>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={80}
                  placeholder="Guardias enero–febrero"
                  className="mt-1 w-full min-h-[48px] px-3 text-base border-2 border-gray-300 rounded-xl bg-white focus:border-blue-600 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-sm font-semibold text-gray-700">Archivo (imagen o PDF, hasta 5 MB)</span>
                <input type="file" accept={ACCEPT} onChange={(e) => setFile(pickFile(e))} className="mt-1 block w-full text-base" />
              </label>
              <div className="flex gap-2">
                <Button type="submit" className="flex-1" disabled={saving || !file || !title.trim()}>
                  {saving ? 'Guardando...' : 'Guardar'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={saving}
                  onClick={() => {
                    setAdding(false);
                    setFile(null);
                  }}
                >
                  Cancelar
                </Button>
              </div>
            </form>
          </Card>
        )}
      </main>

      {open && (
        <Viewer
          key={`${open.id}-${open.updatedAt}`}
          calendar={open}
          onClose={close}
          onChanged={load}
          onDeleted={async () => {
            close();
            await load();
          }}
        />
      )}
    </div>
  );
}

/** El diagrama a pantalla completa: un toque amplía o vuelve, y también se puede pellizcar. */
function Viewer({
  calendar,
  onClose,
  onChanged,
  onDeleted,
}: {
  calendar: CalendarSummary;
  onClose: () => void;
  onChanged: () => Promise<void>;
  onDeleted: () => Promise<void>;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [busy, setBusy] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  /** Punto tocado, como fracción de la imagen: al ampliar queda en el centro de la pantalla. */
  const focus = useRef({ x: 0, y: 0 });

  const toggleZoom = (event: MouseEvent<HTMLImageElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    focus.current = { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height };
    setZoomed((z) => !z);
  };

  useLayoutEffect(() => {
    const view = scroller.current;
    const image = view?.querySelector('img');
    if (!zoomed || !view || !image) return;
    view.scrollLeft = focus.current.x * image.offsetWidth - view.clientWidth / 2;
    view.scrollTop = focus.current.y * image.offsetHeight - view.clientHeight / 2;
  }, [zoomed]);

  useEffect(() => {
    let cancelled = false;
    let created: string | null = null;
    calendarsApi
      .fetchCalendarFile(calendar.id)
      .then((blob) => {
        if (cancelled) return;
        created = URL.createObjectURL(blob);
        setUrl(created);
      })
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : 'No se pudo abrir el calendario'));
    return () => {
      cancelled = true;
      if (created) URL.revokeObjectURL(created);
    };
  }, [calendar.id]);

  const replace = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = pickFile(event);
    if (!file) return;
    setBusy(true);
    try {
      await calendarsApi.replaceCalendarFile(calendar.id, file);
      notifySuccess('Calendario actualizado');
      await onChanged();
    } catch (e) {
      notifyError('No se pudo actualizar el calendario', e);
    } finally {
      input.value = '';
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`¿Eliminar "${calendar.title}"?`)) return;
    setBusy(true);
    try {
      await calendarsApi.deleteCalendar(calendar.id);
      notifySuccess('Calendario eliminado');
      await onDeleted();
    } catch (e) {
      notifyError('No se pudo eliminar el calendario', e);
      setBusy(false);
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-label={calendar.title} className="fixed inset-0 z-50 flex flex-col bg-white safe-top safe-bottom">
      <div className="flex items-center gap-3 border-b border-gray-200 px-4 py-3">
        <h2 className="min-w-0 flex-1 break-words text-lg font-bold text-gray-900">{calendar.title}</h2>
        <button type="button" onClick={onClose} aria-label="Cerrar" className="p-2 -mr-2 rounded-lg active:bg-gray-100">
          <XIcon className="w-6 h-6" />
        </button>
      </div>

      <div ref={scroller} className="flex-1 overflow-auto bg-gray-100">
        {error && <p className="p-4 text-sm text-red-600">{error}</p>}
        {!url && !error && <p className="p-4 text-gray-500">Cargando...</p>}
        {url && calendar.mimeType === 'application/pdf' && (
          <div className="p-6 text-center">
            <a href={url} target="_blank" rel="noreferrer" className="inline-block rounded-xl bg-blue-600 px-6 py-4 font-semibold text-white">
              Abrir PDF
            </a>
          </div>
        )}
        {url && calendar.mimeType !== 'application/pdf' && (
          <img
            src={url}
            alt={calendar.title}
            onClick={toggleZoom}
            className={zoomed ? 'w-[250%] max-w-none cursor-zoom-out' : 'mx-auto w-full max-w-3xl cursor-zoom-in'}
          />
        )}
      </div>

      <div className="flex items-center gap-2 border-t border-gray-200 px-4 py-3">
        <label
          className={`flex-1 rounded-xl bg-blue-600 px-4 py-3 text-center font-semibold text-white ${busy ? 'opacity-50' : 'cursor-pointer active:bg-blue-700'}`}
        >
          {busy ? 'Guardando...' : 'Actualizar archivo'}
          <input type="file" accept={ACCEPT} onChange={replace} disabled={busy} className="sr-only" />
        </label>
        <button type="button" onClick={remove} disabled={busy} className="rounded-xl px-4 py-3 font-semibold text-red-600 active:bg-red-50">
          Eliminar
        </button>
      </div>
    </div>
  );
}
