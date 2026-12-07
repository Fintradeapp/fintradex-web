'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Titulo } from '@/components/ui';
import { EtiquetaTV, PermisoTV, RetirarTV, WidgetTV, useConsentimientoTV } from '@/components/TradingView';

// Símbolos de TradingView que se pueden mostrar en los widgets gratuitos (comprobados al publicar).
const GRUPOS = [
  { title: 'Índices', symbols: [
    { s: 'BME:IBC', d: 'IBEX 35' }, { s: 'FOREXCOM:GRXEUR', d: 'Alemania 40 (CFD sobre el DAX)' }, { s: 'OANDA:EU50EUR', d: 'Europa 50 (CFD sobre el Euro Stoxx 50)' },
    { s: 'FOREXCOM:SPXUSD', d: 'S&P 500 (CFD)' }, { s: 'FOREXCOM:NSXUSD', d: 'Nasdaq 100 (CFD)' }, { s: 'FOREXCOM:DJI', d: 'Dow Jones 30 (CFD)' },
    { s: 'FOREXCOM:UKXGBP', d: 'FTSE 100 (CFD)' }, { s: 'FOREXCOM:JPXJPY', d: 'Japón 225 (CFD sobre el Nikkei)' },
  ] },
  { title: 'Divisas', symbols: [
    { s: 'FX:EURUSD', d: 'EUR/USD' }, { s: 'FX:GBPUSD', d: 'GBP/USD' }, { s: 'FX:USDJPY', d: 'USD/JPY' },
    { s: 'FX:EURGBP', d: 'EUR/GBP' }, { s: 'FX:USDMXN', d: 'USD/MXN' }, { s: 'FX:AUDUSD', d: 'AUD/USD' },
  ] },
  { title: 'Materias primas', symbols: [
    { s: 'OANDA:XAUUSD', d: 'Oro' }, { s: 'OANDA:XAGUSD', d: 'Plata' }, { s: 'TVC:UKOIL', d: 'Petróleo Brent' }, { s: 'TVC:USOIL', d: 'Petróleo WTI' },
  ] },
  { title: 'Criptomonedas', symbols: [
    { s: 'BITSTAMP:BTCUSD', d: 'Bitcoin' }, { s: 'BITSTAMP:ETHUSD', d: 'Ethereum' }, { s: 'COINBASE:SOLUSD', d: 'Solana' }, { s: 'BITSTAMP:XRPUSD', d: 'XRP' },
  ] },
];
const TODOS = GRUPOS.flatMap((g) => g.symbols);
const CINTA = ['BME:IBC', 'FOREXCOM:GRXEUR', 'FOREXCOM:SPXUSD', 'FX:EURUSD', 'OANDA:XAUUSD', 'TVC:UKOIL', 'BITSTAMP:BTCUSD', 'BITSTAMP:ETHUSD'];

export default function MercadoReal() {
  const { aceptado } = useConsentimientoTV();
  const [simbolo, setSimbolo] = useState('FX:EURUSD');
  return (
    <div className="space-y-4">
      <Titulo sub="Cotizaciones de mercados reales para observar y aprender. Esta página es solo de consulta: no se puede operar desde aquí.">Mercado real</Titulo>
      <div className="rounded-xl bg-marino p-4 text-sm text-white" data-testid="aviso-mercado-real">
        <p className="flex flex-wrap items-center gap-2"><EtiquetaTV /> <strong className="text-oro">Separado del simulador.</strong></p>
        <p className="mt-2">Estos datos son <strong>reales</strong> y normalmente llegan <strong>con retraso</strong> (a menudo de 15 minutos o más en índices y acciones). Los sirve TradingView y <strong>no se usan</strong> para calcular los precios ni las órdenes del simulador. Las horas que ves en cada panel las indica TradingView.</p>
        <p className="mt-1 text-white/80">Para practicar con dinero virtual, ve al <Link className="underline hover:text-oro" href="/simulador">simulador</Link>; allí cada precio indica si es simulado o real. Nada de esta página es una recomendación de inversión.</p>
      </div>
      {!aceptado ? <PermisoTV /> : (
        <>
          <WidgetTV tipo="ticker-tape" titulo="Cinta de cotizaciones" alto={46}
            config={{ symbols: CINTA.map((s) => ({ proName: s, title: TODOS.find((x) => x.s === s)?.d ?? s })), showSymbolLogo: false, displayMode: 'adaptive' }} />
          <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
            <WidgetTV tipo="market-overview" titulo="Resumen de mercados" alto={560}
              config={{ width: '100%', height: 560, dateRange: '1D', showChart: true, showSymbolLogo: false, showFloatingTooltip: true,
                tabs: GRUPOS.map((g) => ({ title: g.title, symbols: g.symbols.map((x) => ({ s: x.s, d: x.d })) })) }} />
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm">
                <span className="etiqueta m-0">Gráfico de</span>
                <select className="campo w-auto" value={simbolo} onChange={(e) => setSimbolo(e.target.value)} data-testid="tv-simbolo">
                  {GRUPOS.map((g) => <optgroup key={g.title} label={g.title}>{g.symbols.map((x) => <option key={x.s} value={x.s}>{x.d}</option>)}</optgroup>)}
                </select>
              </label>
              <WidgetTV tipo="advanced-chart" titulo={`Gráfico · ${TODOS.find((x) => x.s === simbolo)?.d}`} alto={500}
                config={{ symbol: simbolo, width: '100%', height: 500, interval: '60', timezone: 'Europe/Madrid', style: '1', allow_symbol_change: false, hide_side_toolbar: true, save_image: false, calendar: false, support_host: 'https://www.tradingview.com' }} />
            </div>
          </div>
          <p className="text-xs text-texto-2">El gráfico usa la hora de Madrid. Algunos índices se muestran mediante el CFD de un intermediario, que sigue al índice pero puede diferir ligeramente de él; el nombre del panel indica el origen exacto. <RetirarTV /></p>
        </>
      )}
    </div>
  );
}
