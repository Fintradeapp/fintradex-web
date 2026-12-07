'use client';
import { useEffect, useRef } from 'react';
import { createChart, LineSeries, type UTCTimestamp } from 'lightweight-charts';

export default function GraficoLinea({ series, alto = 320 }: { series: { nombre: string; color: string; puntos: { t: number; v: number }[]; discontinua?: boolean }[]; alto?: number }) {
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!caja.current) return;
    const ch = createChart(caja.current, { autoSize: true, layout: { background: { color: '#fff' }, textColor: '#0B1F3A' }, grid: { vertLines: { color: '#EEF1F6' }, horzLines: { color: '#EEF1F6' } }, timeScale: { timeVisible: true }, localization: { locale: 'es-ES' } });
    for (const s of series) {
      const l = ch.addSeries(LineSeries, { color: s.color, lineWidth: 2, title: s.nombre, lineStyle: s.discontinua ? 2 : 0 });
      const vistos = new Set<number>();
      l.setData(s.puntos.filter((p) => !vistos.has(p.t) && vistos.add(p.t)).map((p) => ({ time: p.t as UTCTimestamp, value: p.v })));
    }
    ch.timeScale().fitContent();
    return () => ch.remove();
  }, [series]);
  return <div ref={caja} style={{ height: alto }} className="w-full" />;
}
