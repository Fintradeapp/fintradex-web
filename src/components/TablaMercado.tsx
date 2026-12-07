'use client';
import Link from 'next/link';
import { num, pct, signo } from '@/lib/cliente/formato';
import { EtiquetaOrigen } from './ui';

export interface FilaInstrumento { simbolo: string; nombre: string; mercado: string; clase: string; divisa: string; decimales: number; cotizacion: { bid: number; ask: number; medio: number; var24: number; abierto: boolean; cambio: number; cambioUSD?: number; origen?: string; t?: number } }

export default function TablaMercado({ filas, compacta = false }: { filas: FilaInstrumento[]; compacta?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="tabla">
        <thead><tr><th>Valor</th>{!compacta && <th>Mercado</th>}<th className="text-right">Último</th><th className="text-right">Var. 24 h</th>{!compacta && <th className="text-right">Compra / Venta</th>}<th>Estado</th></tr></thead>
        <tbody>
          {filas.map((i) => (
            <tr key={i.simbolo} className="hover:bg-niebla">
              <td><Link href={`/valor/${i.simbolo}`} className="font-bold text-marino hover:underline">{i.simbolo}</Link><span className="block text-xs text-texto-2">{i.nombre}</span></td>
              {!compacta && <td className="text-xs">{i.mercado}</td>}
              <td className="text-right font-semibold num">{num(i.cotizacion.medio, i.decimales)} <span className="text-xs text-texto-2">{i.divisa}</span></td>
              <td className={`text-right num ${signo(i.cotizacion.var24)}`}>{pct(i.cotizacion.var24)}</td>
              {!compacta && <td className="text-right text-xs num">{num(i.cotizacion.ask, i.decimales)} / {num(i.cotizacion.bid, i.decimales)}</td>}
              <td className="text-xs">{i.cotizacion.origen === 'real_diario' ? <span className="text-texto-2">◷ Un dato al día</span> : i.cotizacion.abierto ? <span className="text-sube">● Abierto</span> : <span className="text-texto-2">○ {i.cotizacion.origen === 'real_retrasado' ? 'Sin dato reciente' : 'Cerrado'}</span>} <EtiquetaOrigen origen={i.cotizacion.origen} t={i.cotizacion.t} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
