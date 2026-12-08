'use client';
// Barra para elegir el capital virtual inicial (de 500 a 100.000) y la moneda (EUR o USD).
// La escala es logarítmica: con 100 pasos se puede afinar tanto en cantidades pequeñas como grandes.
import { dinero } from '@/lib/cliente/formato';

export const CAPITAL_MIN = 500, CAPITAL_MAX = 100_000, CAPITAL_DEFECTO = 10_000;
export type Moneda = 'EUR' | 'USD';

const PASOS = 200;
const redondeo = (v: number) => (v < 2_000 ? 100 : v < 10_000 ? 500 : v < 50_000 ? 1_000 : 5_000);
export function aCapital(paso: number) {
  const v = CAPITAL_MIN * Math.pow(CAPITAL_MAX / CAPITAL_MIN, paso / PASOS);
  const r = redondeo(v);
  return Math.min(CAPITAL_MAX, Math.max(CAPITAL_MIN, Math.round(v / r) * r));
}
export const aPaso = (capital: number) => Math.round((Math.log(capital / CAPITAL_MIN) / Math.log(CAPITAL_MAX / CAPITAL_MIN)) * PASOS);

const MARCAS = [500, 1_000, 5_000, 10_000, 50_000, 100_000];

export default function BarraCapital({ capital, moneda, cambiar, id = 'capital' }: { capital: number; moneda: Moneda; cambiar: (capital: number, moneda: Moneda) => void; id?: string }) {
  const paso = aPaso(capital);
  return (
    <div className="space-y-2 rounded-xl border border-linea bg-niebla/60 p-3" data-testid="barra-capital">
      <div className="flex items-center justify-between gap-2">
        <label className="etiqueta !mb-0" htmlFor={id}>Capital virtual inicial</label>
        <div className="flex rounded-lg border border-linea bg-white p-0.5 text-xs font-semibold" role="radiogroup" aria-label="Moneda de la cuenta">
          {(['EUR', 'USD'] as const).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={moneda === m} onClick={() => cambiar(capital, m)} data-testid={`moneda-${m}`}
              className={`rounded-md px-2.5 py-1 transition ${moneda === m ? 'bg-marino text-white' : 'text-texto-2 hover:text-marino'}`}>{m === 'EUR' ? '€ Euros' : '$ Dólares'}</button>
          ))}
        </div>
      </div>
      <p className="text-center text-3xl font-extrabold tracking-tight text-marino num" aria-live="polite" data-testid="capital-valor">{dinero(capital, moneda, 0)}</p>
      <input id={id} type="range" min={0} max={PASOS} step={1} value={paso} onChange={(e) => cambiar(aCapital(Number(e.target.value)), moneda)}
        aria-valuetext={dinero(capital, moneda, 0)} data-testid="capital-barra"
        className="w-full cursor-pointer accent-[#C9A227]" />
      <div className="relative h-4 text-[10px] text-texto-2" aria-hidden="true">
        {MARCAS.map((m) => (
          <button key={m} type="button" tabIndex={-1} onClick={() => cambiar(m, moneda)} className="absolute -translate-x-1/2 hover:text-marino"
            style={{ left: `${(aPaso(m) / PASOS) * 100}%` }}>{m >= 1000 ? `${m / 1000}k` : m}</button>
        ))}
      </div>
      <p className="text-[11px] text-texto-2">Dinero virtual: elige con cuánto quieres practicar. Podrás cambiarlo al reiniciar la cuenta.</p>
    </div>
  );
}
