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
    : <Aviso tipo="simulado"><strong>Precios simulados.</strong> Los genera FintradeX con fines educativos: no son cotizaciones reales. Las empresas e índices son ficticios. Dinero virtual.</Aviso>;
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
  if (errorYo && ['usuario_invalido', 'usuario_ocupado'].includes(errorYo.codigo ?? '')) return <CompletarPerfil />;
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
