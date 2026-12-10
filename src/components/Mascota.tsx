'use client';
// FindiX AI: mascota del asistente educativo. Toro dorado de cuerpo entero con birrete de profesor,
// sujetando una tableta con un gráfico. Dibujo propio (SVG) con volumen por degradados, en los colores de FintradeX.
import { useId } from 'react';

export const NOMBRE_IA = 'FindiX AI';
export type Animo = 'normal' | 'feliz' | 'pensando' | 'alerta';

const CAB = 'M60 30 C81 30 93 42 93 59 C93 71 87 79 81 83 L39 83 C33 79 27 71 27 59 C27 42 39 30 60 30 Z';

function defs(k: string) {
  return `<defs>
<radialGradient id="oro${k}" cx="36%" cy="26%" r="85%"><stop offset="0" stop-color="#FFF6D2"/><stop offset=".18" stop-color="#FBE07E"/><stop offset=".48" stop-color="#D9AF32"/><stop offset=".78" stop-color="#A57F16"/><stop offset="1" stop-color="#5E4508"/></radialGradient>
<linearGradient id="bajo${k}" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#3B2A05" stop-opacity="0"/><stop offset="1" stop-color="#3B2A05" stop-opacity=".45"/></linearGradient>
<radialGradient id="oreja${k}" cx="40%" cy="35%" r="80%"><stop offset="0" stop-color="#F7D86C"/><stop offset=".6" stop-color="#B98F1C"/><stop offset="1" stop-color="#5E4508"/></radialGradient>
<radialGradient id="orejaIn${k}" cx="50%" cy="50%" r="60%"><stop offset="0" stop-color="#F6C9A0"/><stop offset="1" stop-color="#D99A55"/></radialGradient>
<linearGradient id="cuerno${k}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#B99A55"/><stop offset=".35" stop-color="#FFFBEF"/><stop offset=".6" stop-color="#EBDCB0"/><stop offset="1" stop-color="#9A7A34"/></linearGradient>
<radialGradient id="hocico${k}" cx="45%" cy="25%" r="85%"><stop offset="0" stop-color="#FFFBF0"/><stop offset=".55" stop-color="#F4E1AE"/><stop offset=".85" stop-color="#DDBA62"/><stop offset="1" stop-color="#B38D2A"/></radialGradient>
<radialGradient id="nariz${k}" cx="40%" cy="30%" r="80%"><stop offset="0" stop-color="#3C2A16"/><stop offset="1" stop-color="#120A04"/></radialGradient>
<radialGradient id="iris${k}" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#3D6FB6"/><stop offset=".55" stop-color="#173563"/><stop offset="1" stop-color="#07152B"/></radialGradient>
<radialGradient id="blanco${k}" cx="45%" cy="35%" r="70%"><stop offset=".6" stop-color="#FFFFFF"/><stop offset="1" stop-color="#D9DEE8"/></radialGradient>
<radialGradient id="marino${k}" cx="32%" cy="25%" r="90%"><stop offset="0" stop-color="#3A64A3"/><stop offset=".45" stop-color="#16315A"/><stop offset="1" stop-color="#050E1C"/></radialGradient>
<linearGradient id="aro${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF4C8"/><stop offset=".3" stop-color="#D9AF32"/><stop offset=".55" stop-color="#FBE07E"/><stop offset=".8" stop-color="#A57F16"/><stop offset="1" stop-color="#5E4508"/></linearGradient>
<linearGradient id="vidrio${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".4" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<radialGradient id="suelo${k}" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#0B1F3A" stop-opacity=".35"/><stop offset="1" stop-color="#0B1F3A" stop-opacity="0"/></radialGradient>
<clipPath id="cab${k}"><path d="${CAB}"/></clipPath><clipPath id="hoc${k}"><ellipse cx="60" cy="85" rx="24" ry="15.5"/></clipPath>
<filter id="sombra${k}" x="-25%" y="-25%" width="150%" height="150%"><feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#0B1F3A" flood-opacity=".38"/></filter>
<filter id="suave${k}"><feGaussianBlur stdDeviation="1.2"/></filter>
</defs>`;
}

function ojo(k: string, x: number, dx: number, dy: number, r: number) {
  return `<ellipse cx="${x}" cy="60" rx="8" ry="9" fill="url(#blanco${k})" stroke="#7C5E10" stroke-opacity=".5" stroke-width=".8"/>
<circle cx="${x + 1 + dx}" cy="${61.5 + dy}" r="${r}" fill="url(#iris${k})"/><circle cx="${x + 1 + dx}" cy="${61.8 + dy}" r="${r * 0.46}" fill="#030A15"/>
<circle cx="${x + 3 + dx}" cy="${59 + dy}" r="2" fill="#fff"/><circle cx="${x - 1 + dx}" cy="${64.5 + dy}" r=".9" fill="#fff" opacity=".8"/>`;
}

function cara(k: string, animo: Animo): [string, string] {
  const ceja = (x: number, sube = 0) => `<path d="M${x - 8} ${57 - sube} Q${x} ${49 - sube} ${x + 8} ${57 - sube}" stroke="#7C5E10" stroke-width="1.6" fill="none" opacity=".6" stroke-linecap="round"/>`;
  switch (animo) {
    case 'feliz':
      return [`<path d="M39 62 q8 -10 16 0" stroke="#0B1F3A" stroke-width="3.6" fill="none" stroke-linecap="round"/><path d="M65 62 q8 -10 16 0" stroke="#0B1F3A" stroke-width="3.6" fill="none" stroke-linecap="round"/>`,
        `<path d="M50 90 q10 10 20 0 z" fill="#3B2A05"/><path d="M54 93.5 q6 4 12 0" stroke="#D96B5A" stroke-width="2" fill="none" stroke-linecap="round"/>`];
    case 'pensando':
      return [`${ojo(k, 47, 1.5, -2.5, 5.2)}${ojo(k, 73, 1.5, -2.5, 5.2)}${ceja(47)}${ceja(73, 3)}`, `<path d="M53 93 q7 -2 14 1" stroke="#3B2A05" stroke-width="2.6" fill="none" stroke-linecap="round"/>`];
    case 'alerta':
      return [`${ojo(k, 47, 0, 0, 4.4)}${ojo(k, 73, -2, 0, 4.4)}${ceja(47, 3)}${ceja(73, 3)}`, `<ellipse cx="60" cy="93" rx="4" ry="3.4" fill="#3B2A05"/>`];
    default:
      return [`${ojo(k, 47, 0, 0, 5.6)}${ojo(k, 73, -2, 0, 5.6)}${ceja(47)}${ceja(73)}`, `<path d="M51 91.5 q9 7 18 0" stroke="#3B2A05" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M53 94 q7 3.5 14 0" stroke="#D96B5A" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".7"/>`];
  }
}

function cabeza(k: string, animo: Animo) {
  const [ojos, boca] = cara(k, animo);
  return `<g filter="url(#sombra${k})">
<path d="M37 42 C24 40 15 30 13 15 C15 14 17 15 18 16 C23 24 32 29 45 33 Z" fill="url(#cuerno${k})" stroke="#8A6A22" stroke-width="1.1" stroke-linejoin="round"/>
<path d="M33 37 C29 35 27 33 26 30" stroke="#8A6A22" stroke-width="1" fill="none" opacity=".6"/><path d="M15.5 17 C17 22 19 25 22 28" stroke="#fff" stroke-width="1.2" fill="none" opacity=".9" stroke-linecap="round"/>
<path d="M83 42 C96 40 105 30 107 15 C105 14 103 15 102 16 C97 24 88 29 75 33 Z" fill="url(#cuerno${k})" stroke="#8A6A22" stroke-width="1.1" stroke-linejoin="round"/>
<path d="M87 37 C91 35 93 33 94 30" stroke="#8A6A22" stroke-width="1" fill="none" opacity=".6"/><path d="M104.5 17 C103 22 101 25 98 28" stroke="#fff" stroke-width="1.2" fill="none" opacity=".7" stroke-linecap="round"/>
<ellipse cx="21" cy="58" rx="13" ry="7" transform="rotate(22 21 58)" fill="url(#oreja${k})"/><ellipse cx="99" cy="58" rx="13" ry="7" transform="rotate(-22 99 58)" fill="url(#oreja${k})"/>
<ellipse cx="22.5" cy="58" rx="8" ry="3.6" transform="rotate(22 22.5 58)" fill="url(#orejaIn${k})"/><ellipse cx="97.5" cy="58" rx="8" ry="3.6" transform="rotate(-22 97.5 58)" fill="url(#orejaIn${k})"/>
<path d="${CAB}" fill="url(#oro${k})"/>
<g clip-path="url(#cab${k})"><rect x="20" y="30" width="80" height="56" fill="url(#bajo${k})"/>
<path d="M90 46 C94 58 92 72 84 82" stroke="#FFE9A0" stroke-width="2.4" fill="none" opacity=".55" filter="url(#suave${k})"/>
<ellipse cx="40" cy="47" rx="9" ry="4" fill="#fff" opacity=".4" transform="rotate(-25 40 47)" filter="url(#suave${k})"/></g>
${ojos}
<ellipse cx="37" cy="72" rx="5.5" ry="3.2" fill="#E5862C" opacity=".3" filter="url(#suave${k})"/><ellipse cx="83" cy="72" rx="5.5" ry="3.2" fill="#E5862C" opacity=".3" filter="url(#suave${k})"/>
<ellipse cx="60" cy="85" rx="24" ry="15.5" fill="url(#hocico${k})"/>
<g clip-path="url(#hoc${k})"><ellipse cx="60" cy="102" rx="26" ry="9" fill="#8A6A12" opacity=".28" filter="url(#suave${k})"/><ellipse cx="52" cy="76" rx="10" ry="3" fill="#fff" opacity=".6" filter="url(#suave${k})"/></g>
<ellipse cx="51.5" cy="83.5" rx="3.6" ry="2.6" fill="url(#nariz${k})" transform="rotate(-12 51.5 83.5)"/><ellipse cx="68.5" cy="83.5" rx="3.6" ry="2.6" fill="url(#nariz${k})" transform="rotate(12 68.5 83.5)"/>
<ellipse cx="50.6" cy="82.6" rx="1.1" ry=".6" fill="#fff" opacity=".6"/><ellipse cx="67.6" cy="82.6" rx="1.1" ry=".6" fill="#fff" opacity=".6"/>
<path d="M60 86 v4" stroke="#B38D2A" stroke-width="1" opacity=".7"/>${boca}
<path d="M43 34 L60 39.5 L77 34 L77 26 Q60 21.5 43 26 Z" fill="url(#marino${k})"/><path d="M43 34 L60 39.5 L77 34" stroke="#3A64A3" stroke-width=".8" fill="none"/>
<path d="M27 21 L60 9 L93 21 L60 33 Z" fill="url(#marino${k})" stroke="#4A76B8" stroke-width=".9"/><path d="M33 21 L60 11.5 L75 16.8" stroke="#fff" stroke-width="1" fill="none" opacity=".35"/>
<circle cx="60" cy="21" r="2.3" fill="url(#aro${k})"/><path d="M60 21 Q76 20 88 24 L88 37" stroke="url(#aro${k})" stroke-width="1.8" fill="none"/>
<path d="M85.5 36 h5 l1.2 8 h-7.4 z" fill="url(#aro${k})"/>
</g>`;
}

/** SVG completo (sin la etiqueta <svg>) del toro con birrete. `k` hace únicos los identificadores de degradados. */
export function dibujoToro(k: string, animo: Animo) {
  return `${defs(k)}<ellipse cx="60" cy="114.5" rx="30" ry="5" fill="url(#suelo${k})"/>
<g filter="url(#sombra${k})">
<ellipse cx="60" cy="97" rx="24" ry="17" fill="url(#oro${k})"/><ellipse cx="60" cy="102" rx="22" ry="11" fill="url(#bajo${k})"/>
<ellipse cx="60" cy="96" rx="12" ry="10" fill="url(#hocico${k})" opacity=".85"/>
<path d="M44 106 h11 v7 a3 3 0 0 1 -3 3 h-5 a3 3 0 0 1 -3 -3 z" fill="url(#marino${k})"/><path d="M65 106 h11 v7 a3 3 0 0 1 -3 3 h-5 a3 3 0 0 1 -3 -3 z" fill="url(#marino${k})"/>
<path d="M49.5 110 v6 M70.5 110 v6" stroke="#02060D" stroke-width="1"/>
<g transform="rotate(-4 60 96)"><rect x="43" y="85" width="34" height="23" rx="4" fill="url(#marino${k})" stroke="url(#aro${k})" stroke-width="1.8"/>
<path d="M48 102 l6 -6 5 3 10 -10" stroke="#F4D466" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M66 89 h4 v4" stroke="#F4D466" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M45 87 l14 0 -10 19 h-4 z" fill="url(#vidrio${k})" opacity=".7"/></g>
<ellipse cx="41.5" cy="97" rx="6.5" ry="5.5" fill="url(#oreja${k})"/><ellipse cx="78.5" cy="97" rx="6.5" ry="5.5" fill="url(#oreja${k})"/>
<path d="M38 99 h7 M75 99 h7" stroke="#02060D" stroke-width="1.6" stroke-linecap="round"/></g>
<g transform="translate(60 56.5) scale(.66) translate(-60 -62)">${cabeza(k, animo)}</g>`;
}

export default function Mascota({ tam = 64, animo = 'normal', animada = true }: { tam?: number; animo?: Animo; animada?: boolean }) {
  const k = 'fx' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <svg
      className={`mascota ${animada ? 'flota' : ''}`}
      width={tam}
      height={tam}
      viewBox="0 0 120 120"
      role="img"
      aria-label={`${NOMBRE_IA}, mascota toro con birrete`}
      dangerouslySetInnerHTML={{ __html: dibujoToro(k, animo) }}
    />
  );
}
