'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useSyncExternalStore } from 'react';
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
  // La zona de sesión solo se pinta en el navegador, tras montar: el HTML prerenderizado no conoce la sesión.
  const montado = useSyncExternalStore(() => () => {}, () => true, () => false);
  const activo = (h: string) => ruta === h || ruta.startsWith(h + '/');
  const enlace = (h: string) => `relative whitespace-nowrap px-1 py-3 text-[13px] font-medium tracking-wide transition-colors duration-200 hover:text-oro active:text-oro focus-visible:text-oro after:absolute after:inset-x-1 after:bottom-1.5 after:h-px after:origin-left after:bg-oro after:transition-transform after:duration-300 hover:after:scale-x-100 ${activo(h) ? 'text-oro after:scale-x-100' : 'text-white/80 after:scale-x-0'}`;
  return (
    <header className="sticky top-0 z-40 border-b border-oro/30 bg-marino text-white">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 pt-3 sm:px-6">
        <Link href="/" aria-label="FintradeX, inicio" className="shrink-0"><Logo claro /></Link>
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          {!montado || cargando ? null : sesion ? (
            <>
              {yo?.estado && (
                <Link href="/simulador" className="hidden text-right text-xs leading-tight md:block" title={yo.principal ? 'Valoración de tu cuenta virtual' : `Valoración de tu cartera del reto «${yo.reto?.nombre}»`}>
                  <span className="block font-semibold num">{!yo.principal && <span className="mr-1 rounded-sm border border-oro px-1 text-[9px] text-oro">RETO</span>}{din(yo.estado.valor)}</span>
                  <span className={`num ${signo(yo.estado.rentabilidad) === 'sube' ? 'text-green-300' : signo(yo.estado.rentabilidad) === 'baja' ? 'text-red-300' : 'text-white/70'}`}>{pct(yo.estado.rentabilidad)}</span>
                </Link>
              )}
              <Link href="/notificaciones" className="relative p-2 text-white/80 transition-colors hover:text-oro active:text-oro" aria-label={`Notificaciones${yo?.no_leidas ? `: ${yo.no_leidas} sin leer` : ''}`} data-testid="campana">
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0" /></svg>
                {!!yo?.no_leidas && <span className="absolute -right-0.5 -top-0.5 rounded-full bg-oro px-1.5 text-[10px] font-bold text-marino">{yo.no_leidas}</span>}
              </Link>
              <Link href="/cuenta" className={`hidden max-w-[10rem] truncate text-sm font-medium transition-colors hover:text-oro active:text-oro sm:block ${activo('/cuenta') ? 'text-oro' : 'text-white/80'}`} data-testid="menu-usuario">{yo?.perfil?.usuario ?? 'Mi cuenta'}</Link>
              <button onClick={async () => { await salir(); router.push('/'); }} className="border border-white/25 px-3 py-1.5 text-sm font-medium transition-colors hover:border-oro hover:text-oro active:text-oro" data-testid="salir">Salir</button>
            </>
          ) : (
            <>
              <Link href="/entrar" className="px-2 py-1.5 text-sm font-medium text-white/85 transition-colors hover:text-oro active:text-oro">Entra</Link>
              <Link href="/registro" className="border border-oro px-3 py-1.5 text-sm font-semibold text-oro transition-colors hover:bg-oro hover:text-marino active:bg-oro active:text-marino">Registro</Link>
            </>
          )}
        </div>
      </div>
      {/* Menú horizontal: en pantallas pequeñas se desliza de lado. */}
      <nav className="mx-auto max-w-7xl overflow-x-auto px-3 [scrollbar-width:none] sm:px-5 [&::-webkit-scrollbar]:hidden" aria-label="Principal" data-tour="menu">
        <ul className="flex min-w-max items-center gap-3 sm:gap-5 xl:justify-between xl:gap-2">
          {MENU.map((m) => <li key={m.href}><Link href={m.href} className={enlace(m.href)} aria-current={activo(m.href) ? 'page' : undefined}>{m.texto}</Link></li>)}
          {sesion && <li className="sm:hidden"><Link href="/cuenta" className={enlace('/cuenta')}>Mi cuenta</Link></li>}
        </ul>
      </nav>
    </header>
  );
}
