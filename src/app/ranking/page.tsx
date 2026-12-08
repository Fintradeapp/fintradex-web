'use client';
import Link from 'next/link';
import { Cargando, Aviso, Titulo } from '@/components/ui';
import { usarDatos } from '@/lib/cliente/usarDatos';
import { dinero, fecha, pct, signo } from '@/lib/cliente/formato';

export default function Ranking() {
  const { datos, error } = usarDatos<{ ranking: any[] }>('ranking', 300000);
  return (
    <div>
      <Titulo sub="Rentabilidad de cada cartera virtual sobre el capital aportado, según la última valoración horaria. Dinero virtual y precios simulados.">Ranking general</Titulo>
      {error && <Aviso tipo="error">{error}</Aviso>}
      {!datos ? <Cargando /> : datos.ranking.length === 0 ? <p className="tarjeta text-sm">Todavía no hay valoraciones. El ranking se actualiza cada hora.</p> : (
        <table className="tabla">
          <thead><tr><th>#</th><th>Inversor</th><th>País</th><th>Valor de la cartera</th><th>Rentabilidad</th><th>Actualizado</th></tr></thead>
          <tbody>{datos.ranking.map((r, i) => (
            <tr key={r.usuario}><td>{i + 1}</td><td><Link className="enlace" href={`/inversor/${r.usuario}`}>{r.usuario}</Link></td><td>{r.pais ?? '—'}</td><td>{dinero(r.valor, r.divisa === 'USD' ? 'USD' : 'EUR')}</td><td className={signo(r.rentabilidad)}>{pct(r.rentabilidad)}</td><td>{fecha(r.fecha)}</td></tr>
          ))}</tbody>
        </table>
      )}
    </div>
  );
}
