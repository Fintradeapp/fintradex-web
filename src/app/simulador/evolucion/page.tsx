'use client';
import { useMemo } from 'react';
import { ConSesion, Cargando, Titulo } from '@/components/ui';
import GraficoLinea from '@/components/GraficoLinea';
import { usarDatos } from '@/lib/cliente/usarDatos';
import { useSesion } from '@/components/Sesion';
import { eur, pct } from '@/lib/cliente/formato';
import { drawdown } from '@/lib/estadisticas';

function Evolucion() {
  const { yo } = useSesion();
  const { datos } = usarDatos<{ puntos: { t: number; valor: number; depositos: number }[] }>('evolucion');
  const series = useMemo(() => {
    if (!datos || !yo) return [];
    const p = [...datos.puntos, { t: Math.floor(Date.now() / 1000), valor: yo.estado.valor, depositos: yo.estado.depositos }];
    return [
      { nombre: 'Valoración', color: '#0B1F3A', puntos: p.map((x) => ({ t: x.t, v: Number(x.valor) })) },
      { nombre: 'Capital aportado', color: '#C9A227', puntos: p.map((x) => ({ t: x.t, v: Number(x.depositos) })), discontinua: true },
    ];
  }, [datos, yo]);
  if (!datos || !yo) return <Cargando />;
  const dd = drawdown(series[0]?.puntos.map((x) => x.v) ?? []);
  return (
    <div>
      <Titulo sub="Consulta tu evolución en un gráfico. Se guarda una valoración cada hora mientras usas la app (y con el proceso programado del servidor).">Gráfico de evolución</Titulo>
      <div className="mb-3 grid gap-2 sm:grid-cols-3">
        <div className="tarjeta"><p className="text-xs text-texto-2">Valoración actual</p><p className="text-xl font-bold num">{eur(yo.estado.valor)}</p></div>
        <div className="tarjeta"><p className="text-xs text-texto-2">Rentabilidad</p><p className="text-xl font-bold num">{pct(yo.estado.rentabilidad)}</p></div>
        <div className="tarjeta"><p className="text-xs text-texto-2">Caída máxima (drawdown)</p><p className="text-xl font-bold num">{pct(dd * 100)}</p></div>
      </div>
      <div className="tarjeta">{series[0].puntos.length < 3 ? <p className="mb-2 text-sm text-texto-2">Aún hay pocos puntos: la curva se irá completando con el tiempo.</p> : null}<GraficoLinea series={series} /></div>
    </div>
  );
}
export default function Pagina() { return <ConSesion><Evolucion /></ConSesion>; }
