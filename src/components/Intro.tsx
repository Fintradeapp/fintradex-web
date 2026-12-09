'use client';
import { useEffect, useState } from 'react';
import { CLAVE_INTRO } from '@/lib/intro';

// Introducción animada de la marca (≈2,7 s). Se ve una vez por sesión del navegador:
// un script en <head> marca <html class="sin-intro"> si ya se vio, para que no parpadee al recargar.
// Con «reducir movimiento» activado en el sistema, se sustituye por un fundido corto sin partículas.
const DURACION = 2750;

// Partículas doradas: posiciones fijas (no aleatorias) para que el HTML del servidor y del navegador coincidan.
const PARTICULAS = [
  [-170, 40, 3, 0.15], [150, -60, 2, 0.35], [-120, -90, 2, 0.55], [190, 50, 3, 0.25],
  [-60, 110, 2, 0.6], [80, 120, 2, 0.4], [-210, -20, 2, 0.75], [230, -10, 2, 0.5],
  [20, -130, 3, 0.3], [-30, -150, 2, 0.85], [120, -120, 2, 0.7], [-150, 100, 2, 0.95],
  [170, 110, 2, 0.2], [-90, 30, 1.5, 1.0], [60, -30, 1.5, 0.65], [0, 150, 2, 0.45],
] as const;

const LETRAS = 'Fintrade'.split('');

export default function Intro() {
  const [visible, setVisible] = useState(true);
  const [saliendo, setSaliendo] = useState(false);

  useEffect(() => {
    const raiz = document.documentElement;
    if (raiz.classList.contains('sin-intro')) { setVisible(false); return; }
    try { sessionStorage.setItem(CLAVE_INTRO, '1'); } catch { /* navegación privada: se verá cada vez */ }
    raiz.classList.add('intro-activa');
    const corto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // El final lo marca la propia animación (el telón inferior termina de abrirse); el temporizador es solo un seguro.
    const t = window.setTimeout(() => setVisible(false), corto ? 900 : DURACION + 1500);
    const telon = document.querySelector('.intro-telon-abajo');
    const fin = (e: Event) => { if ((e as AnimationEvent).animationName === 'intro-telon-abajo') setVisible(false); };
    telon?.addEventListener('animationend', fin);
    const saltar = () => { setSaliendo(true); window.setTimeout(() => setVisible(false), 450); };
    window.addEventListener('keydown', saltar, { once: true });
    return () => { window.clearTimeout(t); telon?.removeEventListener('animationend', fin); window.removeEventListener('keydown', saltar); };
  }, []);

  useEffect(() => {
    if (!visible) document.documentElement.classList.remove('intro-activa');
  }, [visible]);

  if (!visible) return null;
  return (
    <div className={`intro ${saliendo ? 'intro-saltar' : ''}`} aria-hidden="true" data-testid="intro"
      onClick={() => { setSaliendo(true); window.setTimeout(() => setVisible(false), 450); }}>
      <div className="intro-telon intro-telon-arriba" />
      <div className="intro-telon intro-telon-abajo" />
      <div className="intro-escena">
        <div className="intro-halo" />
        <div className="intro-particulas">
          {PARTICULAS.map(([x, y, t, d], i) => (
            <i key={i} style={{ '--x': `${x}px`, '--y': `${y}px`, '--t': `${t}px`, '--d': `${d}s` } as React.CSSProperties} />
          ))}
        </div>
        <div className="intro-marca">
          <div className="intro-logo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/intro-logo.webp" alt="" width={814} height={520} decoding="sync" fetchPriority="high" />
            <span className="intro-brillo" />
          </div>
          <p className="intro-nombre">
            {LETRAS.map((l, i) => <span key={i} style={{ '--i': i } as React.CSSProperties}>{l}</span>)}
            <span className="intro-x" style={{ '--i': LETRAS.length } as React.CSSProperties}>X</span>
          </p>
          <span className="intro-linea" />
        </div>
        <span className="intro-destello" />
      </div>
    </div>
  );
}
