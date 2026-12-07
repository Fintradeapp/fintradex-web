'use client';
// Elige en qué cartera se opera: la cuenta principal o la cartera propia de un reto.
import { useState } from 'react';
import Link from 'next/link';
import { useSesion } from './Sesion';
import { dinero, fecha } from '@/lib/cliente/formato';

const estado = (inicio: string, fin: string) => { const a = Date.now(); return a < +new Date(inicio) ? 'no empezado' : a < +new Date(fin) ? 'en curso' : 'concluido'; };

export default function SelectorCartera() {
  const { yo, cambiarCuenta } = useSesion();
  const [cambiando, setCambiando] = useState(false);
  if (!yo || (!yo.carteras?.length && yo.principal)) return null;
  const elegir = async (v: string) => { setCambiando(true); await cambiarCuenta(v === 'principal' ? null : v); setCambiando(false); };
  return (
    <div className={`flex flex-wrap items-center gap-2 rounded-xl border-2 p-3 text-sm ${yo.principal ? 'border-linea bg-white' : 'border-oro bg-oro-claro'}`} data-testid="selector-cartera">
      <label className="flex items-center gap-2 font-semibold">
        Cartera:
        <select className="campo w-auto" value={yo.principal ? 'principal' : yo.cuenta_activa} onChange={(e) => elegir(e.target.value)} disabled={cambiando} data-testid="elegir-cartera">
          <option value="principal">Mi cuenta principal (EUR)</option>
          {yo.carteras.map((c) => <option key={c.id} value={c.id}>Reto «{c.reto}» · {dinero(c.capital, c.divisa, 0)} · {estado(c.inicio, c.fin)}</option>)}
        </select>
      </label>
      {yo.reto && (
        <span className="text-texto-2">
          Estás en la cartera del reto <Link className="enlace" href={`/retos/${yo.reto.codigo}`}>«{yo.reto.nombre}»</Link>: capital inicial {dinero(yo.reto.capital, yo.reto.divisa, 0)}, en {yo.reto.divisa === 'USD' ? 'dólares' : 'euros'}.
          {' '}{estado(yo.reto.inicio, yo.reto.fin) === 'no empezado' ? `Podrás operar desde el ${fecha(yo.reto.inicio)}.` : estado(yo.reto.inicio, yo.reto.fin) === 'en curso' ? `Termina el ${fecha(yo.reto.fin)}.` : 'El reto ha concluido: la cartera está cerrada.'}
        </span>
      )}
      {cambiando && <span className="text-texto-2">Cambiando…</span>}
    </div>
  );
}
