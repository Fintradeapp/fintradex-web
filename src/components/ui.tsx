'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useSesion } from './Sesion';
import CompletarPerfil from './CompletarPerfil';

export function Aviso({ tipo = 'info', children }: { tipo?: 'info' | 'error' | 'ok' | 'simulado'; children: ReactNode }) {
  const c = { info: 'border-marino-3/30 bg-white text-marino', error: 'border-baja/40 bg-red-50 text-baja', ok: 'border-sube/40 bg-green-50 text-sube', simulado: 'border-oro bg-oro-claro text-marino' }[tipo];
  return <div role={tipo === 'error' ? 'alert' : 'status'} className={`rounded-lg border px-3 py-2 text-sm ${c}`}>{children}</div>;
}

export function Simulado({ breve = false }: { breve?: boolean }) {
  return breve
    ? <span className="rounded bg-oro-claro px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-oro-oscuro" title="Precio generado por el simulador. No es una cotización real.">Simulado</span>
    : <Aviso tipo="simulado"><strong>Precios simulados, salvo los marcados como «Real».</strong> Las empresas e índices son ficticios y sus precios los genera FintradeX con fines educativos. Las divisas del BCE (cierre diario) usan precios reales. Siempre con dinero virtual.</Aviso>;
}

const fechaOrigen = (t?: number) => (t ? new Date(t).toLocaleString('es-ES', { timeZone: 'Europe/Madrid', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + ' (hora de Madrid)' : '');

/** Procedencia de un precio: «Simulado» o «Real · cierre diario» (BCE). */
export function EtiquetaOrigen({ origen, t, fuente }: { origen?: string; t?: number; fuente?: string }) {
  if (origen !== 'real_diario') return <Simulado breve />;
  const ayuda = `Cambio de referencia del Banco Central Europeo, publicado una vez al día.${t ? ` Dato del ${fechaOrigen(t)}.` : ''}`;
  return <span className="whitespace-nowrap rounded bg-marino px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-oro" title={ayuda} data-testid="origen-real">Real · cierre diario{fuente ? ' · BCE' : ''}</span>;
}

/** Línea con la procedencia y la hora del dato real. */
export function DetalleOrigen({ origen, t }: { origen?: string; t?: number }) {
  if (origen !== 'real_diario') return null;
  return (
    <p className="text-xs text-texto-2" data-testid="detalle-origen">
      <EtiquetaOrigen origen={origen} fuente="si" />{' '}
      Cambio de referencia del <a className="enlace" href="https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.es.html" target="_blank" rel="noopener noreferrer">Banco Central Europeo</a> del {fechaOrigen(t)}. Se publica una vez al día; las órdenes se ejecutan con el siguiente cambio publicado.
    </p>
  );
}

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return <div className="flex items-center gap-2 py-8 text-sm text-texto-2" role="status"><span className="h-4 w-4 animate-spin rounded-full border-2 border-linea border-t-marino" />{texto}</div>;
}

export function Titulo({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return <div className="mb-4"><h1 className="titulo">{children}</h1>{sub && <p className="mt-1 text-sm text-texto-2">{sub}</p>}</div>;
}

/** Muestra el contenido solo con sesión iniciada y perfil completo. */
export function ConSesion({ children, motivo = 'Tienes que abrir una sesión para ver esta página.' }: { children: ReactNode; motivo?: string }) {
  const { sesion, cargando, yo, errorYo } = useSesion();
  if (cargando) return <Cargando />;
  if (!sesion) return (
    <div className="tarjeta mx-auto max-w-lg text-center">
      <p className="mb-4">{motivo}</p>
      <div className="flex justify-center gap-2"><Link href="/entrar" className="boton-primario">Entra</Link><Link href="/registro" className="boton-oro">Regístrate gratis</Link></div>
    </div>
  );
  if (errorYo && ['usuario_invalido', 'usuario_ocupado', 'capital', 'divisa'].includes(errorYo.codigo ?? '')) return <CompletarPerfil />;
  if (errorYo && !yo) return <Aviso tipo="error">{errorYo.mensaje}</Aviso>;
  if (!yo) return <Cargando texto="Preparando tu cuenta…" />;
  return <>{children}</>;
}

export function Pestanas<T extends string>({ opciones, valor, cambiar }: { opciones: [T, ReactNode][]; valor: T; cambiar: (v: T) => void }) {
  return (
    <div className="mb-3 flex flex-wrap gap-1 border-b border-linea" role="tablist">
      {opciones.map(([k, t]) => (
        <button key={k} role="tab" aria-selected={valor === k} onClick={() => cambiar(k)} data-testid={`tab-${k}`}
          className={`-mb-px rounded-t-lg border px-3 py-2 text-sm font-semibold ${valor === k ? 'border-linea border-b-white bg-white text-marino' : 'border-transparent text-texto-2 hover:text-marino'}`}>{t}</button>
      ))}
    </div>
  );
}
