'use client';
import { useMemo, useState } from 'react';
import { interesCompuesto, dividendos, type Frecuencia } from '@/lib/calculadoras';

const eur = (x: number) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: x !== 0 && Math.abs(x) < 100 ? 2 : 0 }).format(Number.isFinite(x) ? x : 0);
const eurCorto = (x: number) => (Math.abs(x) >= 1e6 ? `${(x / 1e6).toLocaleString('es-ES', { maximumFractionDigits: 1 })} M€` : Math.abs(x) >= 1e3 ? `${(x / 1e3).toLocaleString('es-ES', { maximumFractionDigits: 1 })} k€` : `${Math.round(x)} €`);
const leer = (s: string) => { const n = parseFloat(s.replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const leerPct = (s: string) => { const n = parseFloat(s.replace(',', '.')); return Number.isFinite(n) ? n : 0; };

function Campo({ id, etiqueta, valor, cambiar, unidad, ayuda, max }: { id: string; etiqueta: string; valor: string; cambiar: (v: string) => void; unidad: string; ayuda?: string; max?: number }) {
  return (
    <div>
      <label htmlFor={id} className="etiqueta">{etiqueta}</label>
      <div className="relative">
        <input id={id} inputMode="decimal" className="campo num pr-10" value={valor} onChange={(e) => cambiar(e.target.value)}
          onBlur={() => { if (max !== undefined && leerPct(valor) > max) cambiar(String(max)); }} data-testid={id} />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-texto-2">{unidad}</span>
      </div>
      {ayuda && <p className="mt-1 text-xs text-texto-2">{ayuda}</p>}
    </div>
  );
}

function Cifra({ titulo, valor, nota, destacada, testid }: { titulo: string; valor: string; nota?: string; destacada?: boolean; testid?: string }) {
  return (
    <div className={`rounded-xl border p-3 ${destacada ? 'border-marino bg-marino text-white' : 'border-linea bg-white'}`}>
      <p className={`text-xs font-semibold ${destacada ? 'text-oro' : 'text-texto-2'}`}>{titulo}</p>
      <p className="num mt-1 text-xl font-extrabold" data-testid={testid}>{valor}</p>
      {nota && <p className={`mt-1 text-xs ${destacada ? 'text-white/75' : 'text-texto-2'}`}>{nota}</p>}
    </div>
  );
}

const W = 640, H = 260, M = { i: 52, d: 12, a: 14, b: 28 };
/** Paso redondo del eje (1, 2, 2,5 o 5 × 10^k) para que las cuatro marcas sean cifras limpias. */
function pasoRedondo(x: number) {
  const p = Math.pow(10, Math.floor(Math.log10(x))); const f = x / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
}
function ejes(maxDatos: number, n: number) {
  const max = 4 * pasoRedondo(maxDatos / 4);
  const ticks = [0, .25, .5, .75, 1].map((k) => k * max);
  const x = (i: number) => M.i + (n <= 1 ? 0 : (i / (n - 1)) * (W - M.i - M.d));
  const y = (v: number) => H - M.b - (max ? (v / max) * (H - M.a - M.b) : 0);
  return { ticks, x, y };
}

function GraficoLineas({ filas }: { filas: { anio: number; bolsa: number; banco: number; aportado: number }[] }) {
  const max = Math.max(1, ...filas.map((f) => Math.max(f.bolsa, f.banco, f.aportado)));
  const { ticks, x, y } = ejes(max, filas.length);
  const linea = (k: 'bolsa' | 'banco' | 'aportado') => filas.map((f, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(f[k]).toFixed(1)}`).join('');
  const paso = Math.max(1, Math.ceil(filas.length / 8));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Gráfica de la evolución año por año: inversión, banco y dinero aportado">
      {ticks.map((t) => <g key={t}><line x1={M.i} x2={W - M.d} y1={y(t)} y2={y(t)} stroke="#D5DCE6" /><text x={M.i - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#4A5A72">{eurCorto(t)}</text></g>)}
      {filas.map((f, i) => (i % paso === 0 || i === filas.length - 1) && <text key={f.anio} x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#4A5A72">{f.anio}</text>)}
      <path d={linea('aportado')} fill="none" stroke="#9AA7BA" strokeWidth="2" strokeDasharray="5 4" />
      <path d={linea('banco')} fill="none" stroke="#C0392B" strokeWidth="3" />
      <path d={linea('bolsa')} fill="none" stroke="#1E8E5A" strokeWidth="3" />
    </svg>
  );
}

function GraficoBarras({ filas }: { filas: { anio: number; dividendos: number }[] }) {
  const max = Math.max(1, ...filas.map((f) => f.dividendos));
  const { ticks, y } = ejes(max, filas.length);
  const ancho = (W - M.i - M.d) / Math.max(1, filas.length);
  const paso = Math.max(1, Math.ceil(filas.length / 10));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Gráfica de barras con los dividendos de cada año">
      {ticks.map((t) => <g key={t}><line x1={M.i} x2={W - M.d} y1={y(t)} y2={y(t)} stroke="#D5DCE6" /><text x={M.i - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#4A5A72">{eurCorto(t)}</text></g>)}
      {filas.map((f, i) => {
        const x0 = M.i + i * ancho + ancho * .15, h = H - M.b - y(f.dividendos);
        return <g key={f.anio}>
          <rect x={x0} y={y(f.dividendos)} width={ancho * .7} height={Math.max(0, h)} rx="3" fill="#C9A227"><title>{`Año ${f.anio}: ${eur(f.dividendos)}`}</title></rect>
          {(i % paso === 0 || i === filas.length - 1) && <text x={x0 + ancho * .35} y={H - 8} textAnchor="middle" fontSize="11" fill="#4A5A72">{f.anio}</text>}
        </g>;
      })}
    </svg>
  );
}

function Leyenda({ items }: { items: [string, string, boolean?][] }) {
  return <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-texto-2">{items.map(([c, t, discontinua]) => <li key={t} className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-5" style={{ background: discontinua ? `repeating-linear-gradient(90deg, ${c} 0 5px, transparent 5px 9px)` : c, height: 3 }} />{t}</li>)}</ul>;
}

export function CalculadoraInteres() {
  const [inicial, setInicial] = useState('1000');
  const [aporte, setAporte] = useState('100');
  const [rend, setRend] = useState('6');
  const [anios, setAnios] = useState('20');
  const [banco, setBanco] = useState('1');
  const r = useMemo(() => interesCompuesto({ inicial: leer(inicial), mensual: leer(aporte), rendimiento: leerPct(rend), anios: leer(anios), banco: leerPct(banco) }), [inicial, aporte, rend, anios, banco]);
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,20rem)_1fr]">
      <div className="space-y-3">
        <Campo id="ci-inicial" etiqueta="Dinero inicial" valor={inicial} cambiar={setInicial} unidad="€" />
        <Campo id="ci-mensual" etiqueta="Aportación cada mes" valor={aporte} cambiar={setAporte} unidad="€" />
        <Campo id="ci-rend" etiqueta="Rentabilidad anual supuesta" valor={rend} cambiar={setRend} unidad="%" max={100}
          ayuda="Es una hipótesis tuya, no una previsión. Las rentabilidades reales cambian cada año y pueden ser negativas." />
        <Campo id="ci-anios" etiqueta="Años" valor={anios} cambiar={setAnios} unidad="años" max={60} />
        <Campo id="ci-banco" etiqueta="Interés anual de tu cuenta de ahorro" valor={banco} cambiar={setBanco} unidad="%" max={100}
          ayuda="Para comparar: el mismo dinero guardado en el banco (línea roja)." />
      </div>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Cifra titulo="Lo que aportas tú" valor={eur(r.aportado)} nota="Dinero inicial más aportaciones." testid="ci-aportado" />
          <Cifra titulo="Lo que suma el interés compuesto" valor={eur(r.intereses)} nota="Ganancia sobre lo aportado." testid="ci-intereses" />
          <Cifra titulo="Total al final" valor={eur(r.total)} nota="Línea verde de la gráfica." destacada testid="ci-total" />
        </div>
        <div className="tarjeta">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-titulos text-lg font-bold">Invertido frente a guardado en el banco</h3>
            <Leyenda items={[['#1E8E5A', 'Invertido'], ['#C0392B', 'En el banco'], ['#9AA7BA', 'Lo que aportas', true]]} />
          </div>
          <GraficoLineas filas={r.anios} />
          <p className="mt-2 text-sm">En el banco, al <span className="num">{leerPct(banco).toLocaleString('es-ES')} %</span>, llegarías a <strong className="num" data-testid="ci-banco-total">{eur(r.banco)}</strong> con las mismas aportaciones y en el mismo tiempo.</p>
        </div>
        <p className="text-xs text-texto-2">Simulación educativa con una rentabilidad constante que eliges tú. No incluye impuestos, comisiones ni inflación, y no es una previsión ni asesoramiento financiero.</p>
      </div>
    </div>
  );
}

export function CalculadoraDividendos() {
  const [inv, setInv] = useState('10000');
  const [rend, setRend] = useState('3');
  const [frec, setFrec] = useState<Frecuencia>('trimestral');
  const [aporte, setAporte] = useState('0');
  const [anios, setAnios] = useState('10');
  const [reinv, setReinv] = useState(true);
  const r = useMemo(() => dividendos({ inversion: leer(inv), rendimiento: leerPct(rend), frecuencia: frec, mensual: leer(aporte), anios: leer(anios), reinvertir: reinv }), [inv, rend, frec, aporte, anios, reinv]);
  const nombrePago = { mensual: 'cada mes', trimestral: 'cada trimestre', anual: 'cada año' }[frec];
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,20rem)_1fr]">
      <div className="space-y-3">
        <Campo id="cd-inv" etiqueta="1. Dinero invertido" valor={inv} cambiar={setInv} unidad="€" />
        <Campo id="cd-rend" etiqueta="2. Rentabilidad por dividendo anual" valor={rend} cambiar={setRend} unidad="%" max={100}
          ayuda={`Por ejemplo, un 3 % de 10.000 € son 300 € al año. Las empresas pueden subir, bajar o suprimir el dividendo.`} />
        <fieldset>
          <legend className="etiqueta">3. ¿Cada cuánto se cobra?</legend>
          <div className="flex flex-wrap gap-2">
            {(['mensual', 'trimestral', 'anual'] as Frecuencia[]).map((f) => (
              <button key={f} type="button" onClick={() => setFrec(f)} aria-pressed={frec === f} className={frec === f ? 'chip-sel' : 'chip'} data-testid={`cd-frec-${f}`}>{f[0].toUpperCase() + f.slice(1)}</button>
            ))}
          </div>
        </fieldset>
        <div className="rounded-xl border border-linea bg-white p-3">
          <p className="text-sm font-bold">¿Y si sigues aportando y reinviertes?</p>
          <div className="mt-2 space-y-3">
            <Campo id="cd-mensual" etiqueta="Aportación cada mes" valor={aporte} cambiar={setAporte} unidad="€" ayuda="Puede ser cero." />
            <Campo id="cd-anios" etiqueta="Años" valor={anios} cambiar={setAnios} unidad="años" max={60} />
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1 h-4 w-4 accent-marino" checked={reinv} onChange={(e) => setReinv(e.target.checked)} data-testid="cd-reinv" />
              <span><strong>Reinvertir los dividendos</strong><br /><span className="text-xs text-texto-2">Cada cobro se vuelve a invertir y el siguiente es algo mayor.</span></span>
            </label>
          </div>
        </div>
      </div>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Cifra titulo={`Cobrarías ${nombrePago}`} valor={eur(r.porPago)} nota="Con el dinero invertido al principio." destacada testid="cd-pago" />
          <Cifra titulo="Al año" valor={eur(r.alAnio)} nota="Primer año, sin aportaciones." testid="cd-anual" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Cifra titulo="Dividendos del último año" valor={eur(r.ultimoAnio)} testid="cd-ultimo" />
          <Cifra titulo="Media al mes (último año)" valor={eur(r.mensualMedio)} testid="cd-mes" />
          <Cifra titulo="Total cobrado en dividendos" valor={eur(r.acumulado)} testid="cd-acumulado" />
          <Cifra titulo="Valor de la inversión" valor={eur(r.valorFinal)} nota={`Has aportado ${eur(r.aportado)}.`} testid="cd-valor" />
        </div>
        {r.anios.length > 0 && (
          <div className="tarjeta">
            <h3 className="mb-2 font-titulos text-lg font-bold">Dividendos año por año</h3>
            <GraficoBarras filas={r.anios} />
          </div>
        )}
        <p className="text-xs text-texto-2">Simulación educativa: supone que el precio de la acción y la rentabilidad por dividendo no cambian. Importes antes de impuestos y comisiones. No es una previsión ni una recomendación de inversión.</p>
      </div>
    </div>
  );
}
