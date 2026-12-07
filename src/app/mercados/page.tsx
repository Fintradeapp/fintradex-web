'use client';
import { useState } from 'react';
import TablaMercado, { type FilaInstrumento } from '@/components/TablaMercado';
import { Cargando, Simulado, Titulo } from '@/components/ui';
import { usarDatos } from '@/lib/cliente/usarDatos';

export default function Mercados() {
  const { datos, error } = usarDatos<{ instrumentos: FilaInstrumento[] }>('mercado/instrumentos', 30000);
  const [m, setM] = useState('');
  const mercados = datos ? [...new Set(datos.instrumentos.map((i) => i.mercado))] : [];
  return (
    <div>
      <Titulo sub="Cotizaciones de todos los valores del simulador, actualizadas cada 30 segundos.">Mercados</Titulo>
      <Simulado />
      <div className="my-3 flex flex-wrap gap-1"><button className={!m ? 'chip-sel' : 'chip'} onClick={() => setM('')}>Todos</button>{mercados.map((x) => <button key={x} className={m === x ? 'chip-sel' : 'chip'} onClick={() => setM(x)}>{x}</button>)}</div>
      {error && <p className="text-baja">{error}</p>}
      <div className="tarjeta">{datos ? <TablaMercado filas={datos.instrumentos.filter((i) => !m || i.mercado === m)} /> : <Cargando />}</div>
    </div>
  );
}
