'use client';
// Portada «de cine»: una animación 3D propia (velas y línea dorada) que avanza al hacer scroll.
// Se dibuja en un <canvas> a partir de una secuencia de fotogramas WebP (public/cine/h para horizontal, public/cine/v para vertical).
// Con «reducir movimiento» activado no hay scroll largo: se muestra el último fotograma fijo con el texto principal.
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

export const FOTOGRAMAS = 150;
const ruta = (dir: 'h' | 'v', i: number) => `/cine/${dir}/${String(i).padStart(3, '0')}.webp`;

type Fase = { de: number; a: number };
const FASES: Fase[] = [{ de: -1, a: .2 }, { de: .27, a: .47 }, { de: .52, a: .72 }, { de: .8, a: 2 }];
// Opacidad de una fase: entra y sale con un fundido corto.
const opacidad = (p: number, f: Fase) => { const e = .05; return Math.max(0, Math.min(1, (p - f.de) / e, (f.a - p) / e)); };

export default function HeroCine({ sesion }: { sesion: boolean }) {
  const zona = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [p, setP] = useState(0);
  const [quieto, setQuieto] = useState(false);

  useEffect(() => {
    const reducir = window.matchMedia('(prefers-reduced-motion: reduce)');
    const vertical = window.matchMedia('(orientation: portrait)');
    const imgs: (HTMLImageElement | null)[] = new Array(FOTOGRAMAS).fill(null);
    const listos: boolean[] = new Array(FOTOGRAMAS).fill(false);
    let dir: 'h' | 'v' = vertical.matches ? 'v' : 'h';
    let ultimo = -1, raf = 0, vivo = true;

    const pintar = (i: number) => {
      const c = lienzo.current; if (!c) return;
      // Fotograma cargado más cercano (por si aún no han llegado todos).
      let k = i; for (let d = 0; d < FOTOGRAMAS; d++) { if (listos[i - d]) { k = i - d; break; } if (listos[i + d]) { k = i + d; break; } }
      const img = imgs[k]; if (!img || !listos[k]) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight;
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      const g = c.getContext('2d'); if (!g) return;
      // Como object-fit: cover.
      const s = Math.max(c.width / img.naturalWidth, c.height / img.naturalHeight);
      const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
      g.fillStyle = '#071528'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
      ultimo = i;
    };

    const progreso = () => {
      const z = zona.current; if (!z) return 0;
      const r = z.getBoundingClientRect(), recorrido = z.offsetHeight - window.innerHeight;
      return recorrido > 0 ? Math.min(1, Math.max(0, -r.top / recorrido)) : 1;
    };
    const actualizar = () => {
      raf = 0; if (!vivo) return;
      const q = reducir.matches ? 1 : progreso(); setP(q); setQuieto(reducir.matches);
      const i = Math.round(q * (FOTOGRAMAS - 1)); if (i !== ultimo) pintar(i);
    };
    const pedir = () => { if (!raf) raf = requestAnimationFrame(actualizar); };

    const cargar = (orden: number[]) => {
      for (const i of orden) {
        const img = new Image(); img.decoding = 'async'; img.src = ruta(dir, i); imgs[i] = img;
        img.onload = () => { if (!vivo) return; listos[i] = true; if (Math.abs(i - Math.round((reducir.matches ? 1 : progreso()) * (FOTOGRAMAS - 1))) <= 2 || ultimo < 0) { ultimo = -1; pedir(); } };
      }
    };
    const empezar = () => {
      imgs.fill(null); listos.fill(false); ultimo = -1;
      if (reducir.matches) { cargar([FOTOGRAMAS - 1]); return; }
      // Primero el fotograma inicial y uno de cada 8 (para poder saltar), luego el resto.
      const primero = [0, ...Array.from({ length: FOTOGRAMAS }, (_, i) => i).filter((i) => i && i % 8 === 0)];
      cargar(primero);
      const resto = Array.from({ length: FOTOGRAMAS }, (_, i) => i).filter((i) => !primero.includes(i));
      setTimeout(() => vivo && cargar(resto), 400);
    };

    const alCambiarModo = () => { empezar(); pedir(); };
    const alGirar = () => { const d = vertical.matches ? 'v' : 'h'; if (d !== dir) { dir = d; empezar(); } pedir(); };
    empezar();
    window.addEventListener('scroll', pedir, { passive: true });
    window.addEventListener('resize', pedir);
    reducir.addEventListener('change', alCambiarModo);
    vertical.addEventListener('change', alGirar);
    pedir();
    return () => {
      vivo = false; if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', pedir); window.removeEventListener('resize', pedir);
      reducir.removeEventListener('change', alCambiarModo); vertical.removeEventListener('change', alGirar);
    };
  }, []);

  const o = FASES.map((f) => (quieto ? (f === FASES[0] ? 1 : 0) : opacidad(p, f)));
  const capa = (i: number) => ({ opacity: o[i], transform: `translateY(${(1 - o[i]) * 16}px)`, pointerEvents: o[i] > .5 ? 'auto' as const : 'none' as const });
  const botones = sesion
    ? <><Link href="/simulador" className="boton-oro text-base">Ir al simulador</Link><Link href="/aprende" className="rounded-lg border border-white/40 px-4 py-2 font-semibold hover:border-oro hover:text-oro">Seguir aprendiendo</Link></>
    : <><Link href="/registro" className="boton-oro text-base">Crear cuenta gratis</Link><Link href="/entrar" className="rounded-lg border border-white/40 px-4 py-2 font-semibold hover:border-oro hover:text-oro">Ya tengo cuenta</Link></>;

  return (
    <section ref={zona} className={`relative -mt-6 mx-[calc(50%-50vw)] bg-[#071528] ${quieto ? 'h-[88svh]' : 'h-[420svh]'}`} data-testid="inicio-hero" aria-label="Presentación de FintradeX">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <canvas ref={lienzo} className="absolute inset-0 h-full w-full" aria-hidden="true" />
        {/* Velo para que el texto se lea sobre la animación */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#071528]/85 via-[#071528]/35 to-transparent max-md:bg-gradient-to-t max-md:from-[#071528]/90 max-md:via-[#071528]/40" aria-hidden="true" />

        <div className="relative mx-auto flex h-full max-w-7xl items-end px-6 pb-24 pt-24 text-white sm:px-10 md:items-center md:pb-10">
          <div className="relative w-full max-w-xl">
            <div className="transition-[opacity,transform] duration-300" style={capa(0)}>
              <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-oro">Simulador de bolsa educativo</p>
              <h1 className="mt-3 text-4xl font-extrabold leading-tight sm:text-6xl">Aprende a invertir <span className="text-oro">sin arriesgar tu dinero</span></h1>
              <p className="mt-4 max-w-md text-lg text-white/85">Simulador, formación, retos y noticias en una sola cuenta gratuita.</p>
              <div className="mt-7 flex flex-wrap gap-3">{botones}</div>
              <p className="mt-4 text-xs text-white/65">Dinero virtual · Precios simulados salvo los marcados como «Real» · No es asesoramiento financiero</p>
            </div>
            <div className="absolute inset-x-0 bottom-0 transition-[opacity,transform] duration-300 md:bottom-auto md:top-1/2 md:-translate-y-1/2" style={capa(1)} aria-hidden={o[1] < .5}>
              <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-oro">Simulador</p>
              <h2 className="mt-3 text-4xl font-bold leading-tight sm:text-5xl">Practica con dinero virtual</h2>
              <p className="mt-4 max-w-md text-lg text-white/85">Elige tu capital de práctica, de 500 a 100.000 € o $, y opera como en una plataforma real. Si te equivocas, solo pierdes dinero de mentira.</p>
            </div>
            <div className="absolute inset-x-0 bottom-0 transition-[opacity,transform] duration-300 md:bottom-auto md:top-1/2 md:-translate-y-1/2" style={capa(2)} aria-hidden={o[2] < .5}>
              <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-oro">Aprende con método</p>
              <h2 className="mt-3 text-4xl font-bold leading-tight sm:text-5xl">Cada operación, una lección</h2>
              <p className="mt-4 max-w-md text-lg text-white/85">Formación paso a paso, retos con tus amigos y FindiX AI, que revisa tus operaciones virtuales y te explica qué mejorar.</p>
            </div>
            <div className="absolute inset-x-0 bottom-0 transition-[opacity,transform] duration-300 md:bottom-auto md:top-1/2 md:-translate-y-1/2" style={capa(3)} aria-hidden={o[3] < .5}>
              <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-oro">FintradeX</p>
              <h2 className="mt-3 text-4xl font-bold leading-tight sm:text-5xl">Tu primera operación empieza aquí</h2>
              <p className="mt-4 max-w-md text-lg text-white/85">Crea tu cuenta gratis en un minuto. Sin tarjeta y sin datos bancarios.</p>
              <div className="mt-7 flex flex-wrap gap-3">{botones}</div>
            </div>
          </div>
        </div>

        {!quieto && (
          <div className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 text-center text-xs font-semibold uppercase tracking-[0.25em] text-white/70 transition-opacity" style={{ opacity: Math.max(0, 1 - p * 12) }} aria-hidden="true">
            Desliza<span className="mx-auto mt-2 block h-8 w-px animate-pulse bg-oro" />
          </div>
        )}
        <p className="pointer-events-none absolute bottom-2 right-3 text-[10px] text-white/45">Animación ilustrativa · no son precios reales</p>
      </div>
    </section>
  );
}
