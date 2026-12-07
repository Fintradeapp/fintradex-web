'use client';
import { useMemo, useState } from 'react';
import { num, pct, signo } from '@/lib/cliente/formato';
import type { FilaInstrumento } from './TablaMercado';

export default function Buscador({ lista, sel, elegir, seguimiento = [] }: { lista: FilaInstrumento[]; sel: string; elegir: (s: string) => void; seguimiento?: string[] }) {
  const [texto, setTexto] = useState('');
  const [mercado, setMercado] = useState('');
  const mercados = useMemo(() => ['★ Seguimiento', ...new Set(lista.map((i) => i.mercado))], [lista]);
  const t = texto.trim().toLowerCase();
  const filtrada = lista.filter((i) => (!mercado || (mercado === '★ Seguimiento' ? seguimiento.includes(i.simbolo) : i.mercado === mercado)) && (!t || i.simbolo.toLowerCase().includes(t) || i.nombre.toLowerCase().includes(t)));
  return (
    <div className="tarjeta flex flex-col p-3" data-tour="buscador">
      <h2 className="mb-2 font-bold">Mercados</h2>
      <input type="search" className="campo" placeholder="Buscar valor: Iberexa, EURUSD, oro…" value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Buscar valor" data-testid="buscador" />
      <select className="campo mt-2" value={mercado} onChange={(e) => setMercado(e.target.value)} aria-label="Mercado"><option value="">Todos los mercados</option>{mercados.map((m) => <option key={m}>{m}</option>)}</select>
      <ul className="mt-2 max-h-[560px] overflow-y-auto">
        {filtrada.map((i) => (
          <li key={i.simbolo}>
            <button onClick={() => elegir(i.simbolo)} className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left ${sel === i.simbolo ? 'bg-marino text-white' : 'hover:bg-niebla'}`} data-testid={`ins-${i.simbolo}`}>
              <span><span className="text-sm font-bold">{seguimiento.includes(i.simbolo) && <span className="text-oro">★ </span>}{i.simbolo}{i.cotizacion.origen && i.cotizacion.origen !== 'simulado' && <span className={`ml-1 rounded px-1 text-[9px] font-bold ${sel === i.simbolo ? 'bg-oro text-marino' : 'bg-marino text-oro'}`} title={i.cotizacion.origen === 'real_diario' ? 'Precio real: cierre diario del BCE' : 'Precio real con retraso (CoinGecko)'}>REAL</span>}</span><span className={`block max-w-[150px] truncate text-[11px] ${sel === i.simbolo ? 'text-white/70' : 'text-texto-2'}`}>{i.nombre}</span></span>
              <span className="text-right"><span className="block text-sm num">{num(i.cotizacion.medio, i.decimales)}</span><span className={`text-[11px] num ${sel === i.simbolo ? '' : signo(i.cotizacion.var24)}`}>{pct(i.cotizacion.var24)}</span></span>
            </button>
          </li>
        ))}
        {!filtrada.length && <li className="p-2 text-sm text-texto-2">{mercado === '★ Seguimiento' ? 'Aún no sigues ningún valor. Pulsa ☆ Seguir en un valor.' : 'Sin resultados.'}</li>}
      </ul>
    </div>
  );
}
