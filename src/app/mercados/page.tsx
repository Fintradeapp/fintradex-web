'use client';
import { useState } from 'react';
import TablaMercado, { type FilaInstrumento } from '@/components/TablaMercado';
import { Cargando, Simulado, Titulo } from '@/components/ui';
import { usarDatos } from '@/lib/cliente/usarDatos';

export default function Mercados() {
  const { datos, error } = usarDatos<{ instrumentos: FilaInstrumento[]; sin_precio?: string[] }>('mercado/instrumentos', 30000);
  const [m, setM] = useState('');
  const mercados = datos ? [...new Set(datos.instrumentos.map((i) => i.mercado))] : [];
  return (
    <div>
      <Titulo sub="Cotizaciones de todos los valores del simulador. Cada precio indica si es simulado o real (BCE: cierre diario; CoinGecko: con unos minutos de retraso). Para ver mercados reales en detalle, entra en «Mercado real».">Mercados</Titulo>
      <Simulado />
      <div className="my-3 flex flex-wrap gap-1"><button className={!m ? 'chip-sel' : 'chip'} onClick={() => setM('')}>Todos</button>{mercados.map((x) => <button key={x} className={m === x ? 'chip-sel' : 'chip'} onClick={() => setM(x)}>{x}</button>)}</div>
      {error && <p className="text-baja">{error}</p>}
      {!!datos?.sin_precio?.length && <p className="mb-2 text-xs text-texto-2">Ahora mismo no hay precio real disponible para: {datos.sin_precio.join(', ')}. La fuente no responde; vuelve a intentarlo en unos minutos.</p>}
      <div className="tarjeta">{datos ? <TablaMercado filas={datos.instrumentos.filter((i) => !m || i.mercado === m)} /> : <Cargando />}</div>
    </div>
  );
}
