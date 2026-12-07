'use client';
import { ConSesion, Cargando, Titulo } from '@/components/ui';
import { usarDatos } from '@/lib/cliente/usarDatos';
import { estadisticas, porGrupo, type Op } from '@/lib/estadisticas';
import { din, num, pct, signo } from '@/lib/cliente/formato';

function Estad() {
  const { datos } = usarDatos<{ operaciones: Op[] }>('historial?n=500');
  const { datos: ev } = usarDatos<{ puntos: { valor: number }[] }>('evolucion');
  if (!datos || !ev) return <Cargando />;
  const s = estadisticas(datos.operaciones, ev.puntos.map((p) => Number(p.valor)));
  const tarjetas: [string, string, string?][] = [
    ['Operaciones cerradas', String(s.n)], ['Tasa de aciertos', s.aciertos == null ? '—' : pct(s.aciertos * 100, 1).replace('+', '')],
    ['Resultado neto', din(s.neto), signo(s.neto)], ['Profit factor', s.profitFactor === Infinity ? '∞' : num(s.profitFactor)],
    ['Expectativa por operación', din(s.expectativa), signo(s.expectativa)], ['Ganancia media', din(s.gananciaMedia)], ['Pérdida media', din(s.perdidaMedia)],
    ['Mejor / peor', `${din(s.mejor)} / ${din(s.peor)}`], ['Racha ganadora / perdedora', `${s.mejorRacha} / ${s.peorRacha}`],
    ['Cierres por stop loss / stop profit', `${s.stops} / ${s.objetivos}`], ['Cierres forzosos', String(s.forzosos)], ['Comisiones pagadas', din(s.comisiones)],
    ['Caída máxima (drawdown)', pct(s.maxDrawdown * 100)], ['Acierto mínimo necesario', s.aciertoMinimo == null ? '—' : `${num(s.aciertoMinimo * 100, 1)} %`],
  ];
  return (
    <div>
      <Titulo sub="Calculadas sobre tus operaciones cerradas (total o parcialmente). El resultado neto descuenta la comisión de cierre.">Estadísticas</Titulo>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{tarjetas.map(([t, v, c]) => <div key={t} className="tarjeta"><p className="text-xs text-texto-2">{t}</p><p className={`text-lg font-bold num ${c ?? ''}`}>{v}</p></div>)}</div>
      {s.n > 0 && (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {[['Por valor', porGrupo(datos.operaciones, (o) => o.simbolo)], ['Por tipo de producto', porGrupo(datos.operaciones, (o) => (o.producto === 'cfd' ? 'CFD' : 'Acciones / contado'))]].map(([t, g]: any) => (
            <div key={t} className="tarjeta"><h2 className="mb-2 font-bold">{t}</h2><table className="tabla"><thead><tr><th>Grupo</th><th className="text-right">Op.</th><th className="text-right">Aciertos</th><th className="text-right">Neto</th></tr></thead><tbody>{g.map((x: any) => <tr key={x.grupo}><td>{x.grupo}</td><td className="text-right">{x.n}</td><td className="text-right num">{num((x.aciertos ?? 0) * 100, 0)} %</td><td className={`text-right num ${signo(x.neto)}`}>{din(x.neto)}</td></tr>)}</tbody></table></div>
          ))}
        </div>
      )}
      {s.n > 0 && s.n < 30 && <p className="mt-3 text-sm text-texto-2">Con {s.n} operaciones cerradas, las conclusiones son provisionales: se necesitan al menos 30.</p>}
    </div>
  );
}
export default function Pagina() { return <ConSesion><Estad /></ConSesion>; }
