'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ConSesion, Cargando, Pestanas, Simulado, EtiquetaOrigen } from '@/components/ui';
import SelectorCartera from '@/components/SelectorCartera';
import { useSesion } from '@/components/Sesion';
import ResumenCuenta from '@/components/ResumenCuenta';
import Buscador from '@/components/Buscador';
import Grafico, { type LineaPrecio } from '@/components/Grafico';
import PanelOrden from '@/components/PanelOrden';
import { TablaPosiciones, TablaPendientes } from '@/components/Cartera';
import TablaMercado, { type FilaInstrumento } from '@/components/TablaMercado';
import Tutorial from '@/components/Tutorial';
import BannerMateriales from '@/components/BannerMateriales';
import BotonSeguir from '@/components/BotonSeguir';
import { usarDatos } from '@/lib/cliente/usarDatos';
import { num, pct, signo } from '@/lib/cliente/formato';

function Panel() {
  const { yo, recargar } = useSesion();
  const { datos, recargar: recargarMercado } = usarDatos<{ instrumentos: (FilaInstrumento & { margen: number; contado: boolean; horario: string })[] }>('mercado/instrumentos', 30000);
  const [sel, setSel] = useState('IBX');
  const [tab, setTab] = useState<'cartera' | 'ordenes' | 'seguimiento'>('cartera');
  const [tutorial, setTutorial] = useState(false);
  const claveTut = `fintradex.tutorial.${yo?.perfil?.id}`;

  useEffect(() => {
    const s = new URLSearchParams(location.search).get('s') ?? localStorage.getItem('fintradex.valor');
    if (s) setSel(s);
    if (!localStorage.getItem(claveTut)) setTutorial(true);
  }, [claveTut]);
  useEffect(() => { const id = setInterval(() => document.visibilityState === 'visible' && recargar(), 30000); return () => clearInterval(id); }, [recargar]);

  const elegir = (s: string) => { setSel(s); localStorage.setItem('fintradex.valor', s); };
  const ins = datos?.instrumentos.find((i) => i.simbolo === sel);
  const lineas = useMemo<LineaPrecio[]>(() => (yo?.posiciones ?? []).filter((p) => p.simbolo === sel).flatMap((p) => [
    { precio: Number(p.precio_medio), color: 'entrada' as const, texto: `${p.lado === 'largo' ? 'Compra' : 'Venta'} ${num(p.cantidad, 0)}` },
    ...(p.stop_loss ? [{ precio: Number(p.stop_loss), color: 'stop' as const, texto: 'Stop loss' }] : []),
    ...(p.stop_profit ? [{ precio: Number(p.stop_profit), color: 'objetivo' as const, texto: 'Stop profit' }] : []),
  ]), [yo?.posiciones, sel]);
  if (!yo || !datos) return <Cargando />;
  const seguidos = datos.instrumentos.filter((i) => yo.seguimiento.includes(i.simbolo));

  return (
    <div className="space-y-4">
      <BannerMateriales compacta />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="titulo">{yo.principal ? 'Mi Cartera' : `Cartera del reto «${yo.reto?.nombre ?? ''}»`}</h1>
        <div className="flex flex-wrap gap-2 text-sm">
          <Link href="/simulador/historial" className="boton">Historial</Link>
          <Link href="/simulador/evolucion" className="boton">Evolución</Link>
          <Link href="/simulador/estadisticas" className="boton">Estadísticas</Link>
          <Link href="/simulador/diario" className="boton">Diario</Link>
          <Link href="/simulador/findix" className="boton-oro">FindiX AI</Link>
          <button className="boton" onClick={() => setTutorial(true)} aria-label="Ver el tutorial">?</button>
        </div>
      </div>
      <SelectorCartera />
      <ResumenCuenta yo={yo} />
      <Simulado />
      <div className="grid gap-4 lg:grid-cols-[260px_1fr_320px]">
        <Buscador lista={datos.instrumentos} sel={sel} elegir={elegir} seguimiento={yo.seguimiento} />
        <section className="tarjeta min-w-0" data-tour="grafico">
          {ins && (
            <>
              <div className="mb-2 flex flex-wrap items-baseline gap-x-3">
                <h2 className="text-xl font-bold">{ins.simbolo}</h2><span className="text-sm text-texto-2">{ins.nombre} · {ins.mercado}</span>
                <span className="ml-auto text-xl font-bold num">{num(ins.cotizacion.medio, ins.decimales)} <span className="text-sm">{ins.divisa}</span></span>
                <span className={`text-sm num ${signo(ins.cotizacion.var24)}`}>{pct(ins.cotizacion.var24)}</span>
                <EtiquetaOrigen origen={ins.cotizacion.origen} t={ins.cotizacion.t} />
              </div>
              <div className="mb-2 flex gap-2"><BotonSeguir simbolo={ins.simbolo} /><Link href={`/valor/${ins.simbolo}`} className="boton text-xs">Ficha y foro del valor</Link></div>
              <Grafico simbolo={ins.simbolo} decimales={ins.decimales} lineas={lineas} />
            </>
          )}
        </section>
        <section className="tarjeta">
          <h2 className="mb-2 font-bold">Orden · {sel}</h2>
          {ins && <PanelOrden key={ins.simbolo} ins={ins} alTerminar={recargarMercado} />}
        </section>
      </div>
      <section className="tarjeta" data-tour="pestanas">
        <Pestanas valor={tab} cambiar={setTab} opciones={[['cartera', `Posiciones (${yo.posiciones.length})`], ['ordenes', `Órdenes en cola (${yo.pendientes.length})`], ['seguimiento', `Seguimiento (${yo.seguimiento.length})`]]} />
        {tab === 'cartera' && <TablaPosiciones yo={yo} />}
        {tab === 'ordenes' && <TablaPendientes yo={yo} />}
        {tab === 'seguimiento' && (seguidos.length ? <TablaMercado filas={seguidos} /> : <p className="py-4 text-sm text-texto-2">Añade valores a tu lista con «☆ Seguir».</p>)}
      </section>
      {tutorial && <Tutorial cerrar={() => { setTutorial(false); localStorage.setItem(claveTut, '1'); }} />}
    </div>
  );
}

export default function Simulador() {
  return <ConSesion motivo="Entra o regístrate gratis para empezar a invertir con dinero virtual: tú eliges el capital, de 500 a 100.000 € o $."><Panel /></ConSesion>;
}
