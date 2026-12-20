'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Logo from './Logo';
import { useSesion } from './Sesion';
import { din, pct, signo } from '@/lib/cliente/formato';

const MENU = [
  { href: '/simulador', texto: 'Simulador' },
  { href: '/mercados', texto: 'Mercados' },
  { href: '/mercado-real', texto: 'Mercado real' },
  { href: '/retos', texto: 'Retos' },
  { href: '/ranking', texto: 'Ranking' },
  { href: '/comunidad', texto: 'Comunidad' },
  { href: '/foros', texto: 'Foros' },
  { href: '/radar', texto: 'Radar' },
  { href: '/aprende', texto: 'Aprende' },
  { href: '/calculadoras', texto: 'Calculadoras' },
];

export default function Cabecera() {
  const { sesion, yo, salir, cargando } = useSesion();
  const ruta = usePathname();
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  // La zona de sesión solo se pinta en el navegador, tras montar: el HTML prerenderizado no conoce la sesión.
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);
  const activo = (h: string) => ruta === h || ruta.startsWith(h + '/');
  return (
    <header className="sticky top-0 z-40 border-b-4 border-oro bg-marino text-white">
      <div className="mx-auto flex max-w-7xl items-center gap-2 px-3 py-3 sm:gap-4 sm:px-4">
        <Link href="/" aria-label="FintradeX, inicio" className="shrink-0"><Logo claro /></Link>
        <nav className="hidden min-w-0 flex-1 items-center gap-0.5 xl:flex" aria-label="Principal" data-tour="menu">
          {MENU.map((m) => (
            <Link key={m.href} href={m.href} className={`whitespace-nowrap rounded-md px-2 py-2 text-[13px] font-semibold transition ${activo(m.href) ? 'bg-marino-3 text-oro' : 'text-white/90 hover:bg-marino-2 hover:text-white'}`}>{m.texto}</Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {!montado || cargando ? null : sesion ? (
            <>
              {yo?.estado && (
                <Link href="/simulador" className="hidden text-right text-xs leading-tight md:block xl:hidden" title={yo.principal ? 'Valoración de tu cuenta virtual' : `Valoración de tu cartera del reto «${yo.reto?.nombre}»`}>
                  <span className="block font-bold num">{!yo.principal && <span className="mr-1 rounded bg-oro px-1 text-[9px] text-marino">RETO</span>}{din(yo.estado.valor)}</span>
                  <span className={`num ${signo(yo.estado.rentabilidad) === 'sube' ? 'text-green-300' : signo(yo.estado.rentabilidad) === 'baja' ? 'text-red-300' : 'text-white/70'}`}>{pct(yo.estado.rentabilidad)}</span>
                </Link>
              )}
              <Link href="/notificaciones" className="relative rounded-md p-2 hover:bg-marino-2" aria-label={`Notificaciones${yo?.no_leidas ? `: ${yo.no_leidas} sin leer` : ''}`} data-testid="campana">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0" /></svg>
                {!!yo?.no_leidas && <span className="absolute -right-0.5 -top-0.5 rounded-full bg-oro px-1.5 text-[10px] font-bold text-marino">{yo.no_leidas}</span>}
              </Link>
              <Link href="/cuenta" className="hidden max-w-[10rem] truncate rounded-md px-2 py-2 text-sm font-semibold hover:bg-marino-2 sm:block xl:max-w-[7rem]" data-testid="menu-usuario">{yo?.perfil?.usuario ?? 'Mi cuenta'}</Link>
              <button onClick={async () => { await salir(); router.push('/'); }} className="rounded-md border border-white/30 px-3 py-1.5 text-sm font-semibold hover:border-oro hover:text-oro" data-testid="salir">Salir</button>
            </>
          ) : (
            <>
              <span className="hidden text-xs text-white/70 sm:inline xl:hidden">¿Tienes cuenta?</span>
              <Link href="/entrar" className="rounded-md border border-white/30 px-3 py-1.5 text-sm font-semibold hover:border-oro hover:text-oro">Entra</Link>
              <span className="hidden text-xs text-white/70 sm:inline xl:hidden">¿Eres nuevo?</span>
              <Link href="/registro" className="rounded-md bg-oro px-3 py-1.5 text-sm font-bold text-marino hover:brightness-105">Registro</Link>
            </>
          )}
          <button className="rounded-md p-2 hover:bg-marino-2 xl:hidden" onClick={() => setAbierto((v) => !v)} aria-expanded={abierto} aria-label="Menú">
            <svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path d="M3 6h18M3 12h18M3 18h18" /></svg>
          </button>
        </div>
      </div>
      {abierto && (
        <nav className="border-t border-marino-3 px-4 pb-3 xl:hidden" aria-label="Principal (móvil)">
          {MENU.map((m) => <Link key={m.href} href={m.href} onClick={() => setAbierto(false)} className={`block rounded-md px-3 py-2 font-semibold ${activo(m.href) ? 'text-oro' : ''}`}>{m.texto}</Link>)}
          {sesion && <Link href="/cuenta" onClick={() => setAbierto(false)} className={`block rounded-md px-3 py-2 font-semibold sm:hidden ${activo('/cuenta') ? 'text-oro' : ''}`}>Mi cuenta{yo?.perfil?.usuario ? ` (${yo.perfil.usuario})` : ''}</Link>}
        </nav>
      )}
    </header>
  );
}
