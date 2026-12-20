'use client';
import { useEffect, useRef, useState } from 'react';
import { createChart, createSeriesMarkers, CandlestickSeries, LineSeries, HistogramSeries, LineStyle, type IChartApi, type ISeriesApi, type UTCTimestamp, type IPriceLine, type ISeriesMarkersPluginApi, type Time } from 'lightweight-charts';
import { api } from '@/lib/cliente/api';
import { ema, sma, wma, bollinger, rsi, macd, estocastico, atr, CATALOGO, INDICADORES_INICIALES, PALETA, param, etiqueta, type Ind, type V } from '@/lib/indicadores';
import { DetalleOrigen, Simulado } from './ui';

const C = { navy: '#0B1F3A', oro: '#C9A227', verde: '#1E8E5A', rojo: '#C0392B', gris: '#8A97AB' };
const RANGOS: [string, string][] = [['1D', '1 día'], ['3D', '72 h'], ['1S', '1 semana'], ['1M', '1 mes'], ['3M', '3 meses'], ['6M', '6 meses'], ['1A', '1 año'], ['5A', '5 años']];
const ALTO = 380, ALTO_PANEL = 110;
const linea = (color: string, ancho = 2, extra = {}) => ({ color, lineWidth: ancho as 1 | 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, ...extra });

export interface Marca { t: number; sentido: 'compra' | 'venta'; texto: string }
export interface LineaPrecio { precio: number; color: 'entrada' | 'stop' | 'objetivo'; texto: string }

function usarPref<T>(clave: string, inicial: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(inicial);
  useEffect(() => { try { const x = localStorage.getItem(clave); if (x) setV(JSON.parse(x)); } catch { /* */ } }, [clave]);
  return [v, (n: T) => { setV(n); try { localStorage.setItem(clave, JSON.stringify(n)); } catch { /* */ } }];
}

export default function Grafico({ simbolo, decimales, marcas = [], lineas = [], refresco = 30000 }: { simbolo: string; decimales: number; marcas?: Marca[]; lineas?: LineaPrecio[]; refresco?: number }) {
  const [rango, setRango] = usarPref('fintradex.rango', '1M');
  const [inds, setInds] = usarPref<Ind[]>('fintradex.indicadores', INDICADORES_INICIALES);
  const [panelInd, setPanelInd] = useState(false);
  const [nuevo, setNuevo] = useState('');
  const [velas, setVelas] = useState<V[] | null>(null);
  const [info, setInfo] = useState<{ horario: string; abierto: boolean; origen?: string; t?: number; nota?: string } | null>(null);
  const [error, setError] = useState('');
  const caja = useRef<HTMLDivElement>(null);
  const g = useRef<{ chart: IChartApi; velas: ISeriesApi<'Candlestick'>; marcas: ISeriesMarkersPluginApi<Time>; series: { x: Ind; s: ISeriesApi<any>[] }[]; lineas: IPriceLine[]; ajustar: boolean } | null>(null);
  const clave = JSON.stringify(inds);
  const paneles = inds.filter((x) => CATALOGO.find((c) => c.id === x.id)?.panel).length;

  // Descarga de velas
  useEffect(() => {
    let vivo = true; setVelas(null); setError('');
    const cargar = () => api(`mercado/velas?s=${simbolo}&r=${rango}`).then((d) => { if (vivo) { setVelas(d.velas); setInfo({ horario: d.horario, abierto: d.cotizacion.abierto, origen: d.cotizacion.origen, t: d.cotizacion.t, nota: d.nota }); } }).catch((e) => vivo && setError(e.message));
    cargar();
    const id = refresco ? setInterval(() => document.visibilityState === 'visible' && cargar(), refresco) : null;
    return () => { vivo = false; if (id) clearInterval(id); };
  }, [simbolo, rango, refresco]);

  // Creación del gráfico
  useEffect(() => {
    if (!caja.current) return;
    const intradia = ['1D', '3D', '1S', '1M', '3M'].includes(rango);
    const chart = createChart(caja.current, {
      autoSize: true,
      layout: { background: { color: '#ffffff' }, textColor: C.navy, fontFamily: '"Montserrat Variable", Montserrat, system-ui, sans-serif', panes: { separatorColor: '#D5DCE6' } },
      grid: { vertLines: { color: '#EEF1F6' }, horzLines: { color: '#EEF1F6' } },
      timeScale: { timeVisible: intradia, secondsVisible: false, borderColor: '#D5DCE6' },
      rightPriceScale: { borderColor: '#D5DCE6' },
      localization: { locale: 'es-ES' },
    });
    const v = chart.addSeries(CandlestickSeries, { upColor: C.verde, downColor: C.rojo, borderVisible: false, wickUpColor: C.verde, wickDownColor: C.rojo, priceFormat: { type: 'price', precision: decimales, minMove: 10 ** -decimales } });
    const series: { x: Ind; s: ISeriesApi<any>[] }[] = [];
    let panel = 1, color = 0;
    for (const x of inds) {
      const nombre = etiqueta(x);
      if (['ema', 'sma', 'wma'].includes(x.id)) series.push({ x, s: [chart.addSeries(LineSeries, linea(PALETA[(x.color ?? color++) % PALETA.length], 2, { title: nombre }))] });
      else if (x.id === 'boll') series.push({ x, s: [0, 1, 2].map((i) => chart.addSeries(LineSeries, linea('#2E86C1', 1, { lineStyle: i === 0 ? LineStyle.Dashed : LineStyle.Solid, title: i === 1 ? nombre : '' }))) });
      else if (x.id === 'vol') { const s = chart.addSeries(HistogramSeries, { priceScaleId: 'vol', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false }); chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } }); series.push({ x, s: [s] }); }
      else {
        const i = panel++; const s: ISeriesApi<any>[] = [];
        if (x.id === 'rsi') { s.push(chart.addSeries(LineSeries, linea('#8E44AD', 2, { title: nombre, lastValueVisible: true }), i)); [70, 30].forEach((p) => s[0].createPriceLine({ price: p, color: C.gris, lineStyle: LineStyle.Dotted, lineWidth: 1, axisLabelVisible: false })); }
        if (x.id === 'macd') s.push(chart.addSeries(HistogramSeries, { priceLineVisible: false, lastValueVisible: false }, i), chart.addSeries(LineSeries, linea(C.navy, 2, { title: nombre }), i), chart.addSeries(LineSeries, linea(C.oro, 2), i));
        if (x.id === 'esto') { s.push(chart.addSeries(LineSeries, linea(C.navy, 2, { title: nombre }), i), chart.addSeries(LineSeries, linea(C.oro, 1), i)); [80, 20].forEach((p) => s[0].createPriceLine({ price: p, color: C.gris, lineStyle: LineStyle.Dotted, lineWidth: 1, axisLabelVisible: false })); }
        if (x.id === 'atr') s.push(chart.addSeries(LineSeries, linea('#D35400', 2, { title: nombre, lastValueVisible: true }), i));
        series.push({ x, s });
      }
    }
    chart.panes().forEach((p, i) => p.setHeight(i === 0 ? ALTO : ALTO_PANEL));
    g.current = { chart, velas: v, marcas: createSeriesMarkers(v, []), series, lineas: [], ajustar: true };
    return () => { chart.remove(); g.current = null; };
  }, [simbolo, rango, clave, decimales]); // eslint-disable-line react-hooks/exhaustive-deps

  // Datos
  useEffect(() => {
    const x = g.current; if (!x || !velas) return;
    const t = velas.map((v) => v.time as UTCTimestamp), c = velas.map((v) => v.close);
    const ct = (vals: (number | null | undefined)[]) => vals.map((v, i) => (v == null ? { time: t[i] } : { time: t[i], value: v }));
    x.velas.setData(velas.map(({ time, open, high, low, close }) => ({ time: time as UTCTimestamp, open, high, low, close })));
    for (const { x: d, s } of x.series) {
      const n = param(d, 'n');
      if (d.id === 'ema') s[0].setData(ct(ema(c, n).map((v, i) => (i < n - 1 ? null : v))));
      if (d.id === 'sma') s[0].setData(ct(sma(c, n)));
      if (d.id === 'wma') s[0].setData(ct(wma(c, n)));
      if (d.id === 'boll') { const b = bollinger(c, n, param(d, 'k')); (['media', 'superior', 'inferior'] as const).forEach((k, i) => s[i].setData(ct(b.map((y) => y?.[k])))); }
      if (d.id === 'vol') s[0].setData(velas.map((v) => ({ time: v.time as UTCTimestamp, value: v.volume ?? 0, color: v.close >= v.open ? 'rgba(30,142,90,.35)' : 'rgba(192,57,43,.35)' })));
      if (d.id === 'rsi') s[0].setData(ct(rsi(c, n)));
      if (d.id === 'macd') { const m = macd(c, param(d, 'r'), param(d, 'l'), param(d, 's')); s[0].setData(m.map((y, i) => (y.valido ? { time: t[i], value: y.histograma, color: y.histograma >= 0 ? 'rgba(30,142,90,.6)' : 'rgba(192,57,43,.6)' } : { time: t[i] }))); s[1].setData(ct(m.map((y) => (y.valido ? y.macd : null)))); s[2].setData(ct(m.map((y) => (y.valido ? y.senal : null)))); }
      if (d.id === 'esto') { const e = estocastico(velas, n, param(d, 'd')); s[0].setData(ct(e.k)); s[1].setData(ct(e.d)); }
      if (d.id === 'atr') s[0].setData(ct(atr(velas, n).map((v, i) => (i < n - 1 ? null : v))));
    }
    x.lineas.forEach((l) => x.velas.removePriceLine(l));
    x.lineas = lineas.map((l) => x.velas.createPriceLine({ price: l.precio, color: l.color === 'entrada' ? C.navy : l.color === 'stop' ? C.rojo : C.verde, title: l.texto, lineStyle: l.color === 'entrada' ? LineStyle.Solid : LineStyle.Dashed, lineWidth: 1, axisLabelVisible: true }));
    const t0 = t[0] ?? 0;
    const mk = marcas.filter((m) => m.t >= t0).map((m) => {
      let i = t.findIndex((y) => y > m.t); i = i === -1 ? t.length - 1 : Math.max(0, i - 1);
      return { time: t[i], position: m.sentido === 'compra' ? 'belowBar' as const : 'aboveBar' as const, color: C.oro, shape: m.sentido === 'compra' ? 'arrowUp' as const : 'arrowDown' as const, text: m.texto };
    }).sort((a, b) => a.time - b.time);
    x.marcas.setMarkers(mk);
    if (x.ajustar) { x.chart.timeScale().fitContent(); x.ajustar = false; }
  }, [velas, clave, marcas, lineas]);

  const disponibles = CATALOGO.filter((c) => c.multiple || !inds.some((x) => x.id === c.id));
  const anadir = () => {
    const c = CATALOGO.find((y) => y.id === nuevo); if (!c) return;
    const usados = new Set(inds.map((y) => y.color));
    const x: Ind = { id: c.id, ...Object.fromEntries(c.params.map((q) => [q.k, q.def])) };
    if (['ema', 'sma', 'wma'].includes(c.id)) x.color = PALETA.findIndex((_, i) => !usados.has(i));
    setInds([...inds, x]); setNuevo('');
  };
  const cambiar = (i: number, k: string, valor: string) => {
    const q = CATALOGO.find((c) => c.id === inds[i].id)!.params.find((p) => p.k === k)!;
    setInds(inds.map((x, j) => (j === i ? { ...x, [k]: Math.min(q.max, Math.max(q.min, Number(valor) || q.def)) } : x)));
  };

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-1">
        <div className="flex flex-wrap gap-1" role="group" aria-label="Periodo del gráfico">
          {RANGOS.map(([k, t]) => <button key={k} onClick={() => setRango(k)} className={rango === k ? 'chip-sel' : 'chip'} data-testid={`rango-${k}`}>{t}</button>)}
        </div>
        <button className={`${panelInd ? 'chip-sel' : 'chip'} ml-auto`} onClick={() => setPanelInd((v) => !v)} data-testid="btn-indicadores">Indicadores ({inds.length})</button>
      </div>
      {panelInd && (
        <div className="mb-2 rounded-lg border border-linea bg-niebla p-3 text-sm" data-testid="panel-indicadores">
          <ul className="space-y-1">
            {inds.map((x, i) => (
              <li key={`${i}-${JSON.stringify(x)}`} className="flex flex-wrap items-center gap-2">
                <span className="w-40 font-semibold">{['ema', 'sma', 'wma'].includes(x.id) && <i className="mr-1 inline-block h-2 w-3 rounded" style={{ background: PALETA[(x.color ?? 0) % PALETA.length] }} />}{etiqueta(x)}</span>
                {CATALOGO.find((c) => c.id === x.id)!.params.map((q) => (
                  <label key={q.k} className="text-xs">{q.nombre} <input type="number" className="w-16 rounded border border-linea px-1" min={q.min} max={q.max} step={q.paso ?? 1} defaultValue={String(x[q.k] ?? q.def)} onBlur={(e) => cambiar(i, q.k, e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} /></label>
                ))}
                <button className="text-xs font-semibold text-baja underline" onClick={() => setInds(inds.filter((_, j) => j !== i))}>Quitar</button>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex gap-2">
            <select className="campo max-w-xs" value={nuevo} onChange={(e) => setNuevo(e.target.value)} aria-label="Añadir un nuevo indicador técnico" data-testid="sel-indicador"><option value="">Añadir un nuevo indicador técnico…</option>{disponibles.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>
            <button className="boton-primario" disabled={!nuevo} onClick={anadir} data-testid="anadir-indicador">Añadir al gráfico</button>
          </div>
          <p className="mt-2 text-xs text-texto-2">Los indicadores describen el precio pasado; no predicen el futuro.</p>
        </div>
      )}
      {error && <p className="text-sm text-baja">{error}</p>}
      <div ref={caja} style={{ height: ALTO + paneles * ALTO_PANEL + 30 }} className="w-full" data-testid="grafico" />
      {info?.origen && info.origen !== 'simulado'
        ? <div className="mt-2 space-y-1"><DetalleOrigen origen={info.origen} t={info.t} />{info.nota && <p className="text-xs text-texto-2">{info.nota}</p>}</div>
        : <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-texto-2"><Simulado breve /> Horario: {info?.horario ?? '—'} · {info ? (info.abierto ? 'Mercado abierto' : 'Mercado cerrado: precio del último cierre') : ''}</div>}
    </div>
  );
}
