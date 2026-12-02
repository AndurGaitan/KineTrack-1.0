import { ReactNode } from 'react';
import { ChoiceChips } from '../ChoiceChips';
import { sideOptions, type ItemHelp } from '../../utils/swallowing';
import type { SwallowingFinding, SwallowingSide } from '../../types';

/** Qué se evalúa, cómo y qué observar: un desplegable corto, con las palabras del protocolo. */
export function HelpNote({ help }: { help: ItemHelp }) {
  return (
    <details className="text-xs text-gray-700">
      <summary className="cursor-pointer py-1 font-semibold text-blue-700">Cómo se evalúa</summary>
      <dl className="pb-1 space-y-1">
        <div>
          <dt className="inline font-semibold">Qué se evalúa: </dt>
          <dd className="inline">{help.what}</dd>
        </div>
        {help.how && (
          <div>
            <dt className="inline font-semibold">Consigna: </dt>
            <dd className="inline">{help.how}</dd>
          </div>
        )}
        {help.observe && (
          <div>
            <dt className="inline font-semibold">Qué observar: </dt>
            <dd className="inline">{help.observe}</dd>
          </div>
        )}
        {help.limits && (
          <div className="text-amber-800">
            <dt className="inline font-semibold">Límites: </dt>
            <dd className="inline">{help.limits}</dd>
          </div>
        )}
      </dl>
    </details>
  );
}

export function Panel({ title, subtitle, children }: { title?: string; subtitle?: string; children: ReactNode }) {
  return (
    <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 space-y-4">
      {title && (
        <div>
          <h2 className="text-lg font-bold text-gray-900">{title}</h2>
          {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
        </div>
      )}
      {children}
    </section>
  );
}

/** Un ítem del formulario: título, ayuda opcional y el selector. Sin registrar = no evaluado. */
export function Item({ title, help, children }: { title: string; help?: ItemHelp; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="text-sm font-semibold text-gray-900">{title}</div>
      {children}
      {help && <HelpNote help={help} />}
    </div>
  );
}

export function TextField({
  label,
  value,
  onChange,
  maxLength = 500,
  placeholder,
  rows = 2,
}: {
  label: string;
  value: string | undefined;
  onChange: (next: string | undefined) => void;
  maxLength?: number;
  placeholder?: string;
  rows?: number;
}) {
  return (
    <label className="block text-sm font-medium text-gray-700">
      {label}
      <textarea
        value={value ?? ''}
        rows={rows}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value === '' ? undefined : e.target.value)}
        className="mt-1 w-full rounded-xl border-2 border-gray-300 px-3 py-2 text-base focus:border-blue-600 focus:outline-none"
      />
    </label>
  );
}

export function NumberField({
  label,
  unit,
  value,
  onChange,
  min,
  max,
  step = 1,
}: {
  label: string;
  unit?: string;
  value: number | undefined;
  onChange: (next: number | undefined) => void;
  min: number;
  max: number;
  step?: number;
}) {
  return (
    <label className="block text-sm font-medium text-gray-700">
      {label}
      {unit && <span className="text-gray-500"> ({unit})</span>}
      <input
        type="number"
        inputMode="decimal"
        value={value ?? ''}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          const parsed = e.target.value === '' ? undefined : Number(e.target.value);
          onChange(parsed === undefined || Number.isNaN(parsed) ? undefined : parsed);
        }}
        className="mt-1 w-full min-h-[48px] rounded-xl border-2 border-gray-300 px-3 text-base focus:border-blue-600 focus:outline-none"
      />
    </label>
  );
}

/**
 * Hallazgo de una zona: el estado, y si hay algo anormal, el lado y una nota.
 * Sin elegir nada queda "no evaluado"; "No evaluable" es una respuesta distinta.
 */
export function FindingField<S extends string>({
  title,
  help,
  states,
  abnormal,
  value,
  onChange,
  columns = 3,
}: {
  title: string;
  help: ItemHelp;
  states: { value: S; label: string }[];
  /** Estados que piden lado y nota. */
  abnormal: S[];
  value: SwallowingFinding<S> | undefined;
  onChange: (next: SwallowingFinding<S> | undefined) => void;
  columns?: 2 | 3;
}) {
  const showDetail = !!value && abnormal.includes(value.state);
  return (
    <Item title={title} help={help}>
      <ChoiceChips<S>
        options={states}
        value={value?.state}
        allowClear
        columns={columns}
        onChange={(state) => {
          if (state === '') return onChange(undefined);
          // Al cambiar de estado se descartan el lado y la nota: eran de otro hallazgo.
          onChange({ state });
        }}
      />
      {showDetail && (
        <div className="space-y-2 rounded-xl bg-gray-50 p-3">
          <ChoiceChips<SwallowingSide>
            label="Lado (opcional)"
            options={sideOptions}
            value={value!.side}
            allowClear
            columns={3}
            onChange={(side) => onChange({ ...value!, side: side === '' ? undefined : side })}
          />
          <TextField label="Maniobra y detalle (opcional)" value={value!.note} maxLength={300} rows={1} onChange={(note) => onChange({ ...value!, note })} />
        </div>
      )}
    </Item>
  );
}
