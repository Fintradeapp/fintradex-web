'use client';
// Cabecera «de cine»: una animación 3D propia que avanza al hacer scroll, pintada en un <canvas> a partir de una
// secuencia de fotogramas WebP (`${carpeta}/h/NNN.webp` horizontal y `${carpeta}/v/NNN.webp` vertical).
// Va a 60 fps: el progreso sigue al scroll con un suavizado en cada refresco de pantalla y se funde cada fotograma
// con el siguiente, así no hay saltos entre fotogramas aunque el scroll sea rápido.
// Con «reducir movimiento» no hay scroll largo: se muestra el último fotograma fijo con el primer texto.
import { useEffect, useRef, useState, type ReactNode } from 'react';

type Props = {
  carpeta: string;          // p. ej. '/cine/inicio'
  fotogramas: number;
  fases: ReactNode[];       // textos por fases (el primero se ve al entrar; el último se queda al final)
  etiqueta: string;         // aria-label de la sección
  testid?: string;
  alto?: number;            // altura de la zona de scroll en pantallas (por defecto 4,2)
  aviso?: string;
};

const ruta = (carpeta: string, dir: 'h' | 'v', i: number) => `${carpeta}/${dir}/${String(i).padStart(3, '0')}.webp`;

/** Tramos de scroll de cada fase (0 a 1), con un hueco entre fases para que solo se lea una cada vez. */
export function tramos(n: number) {
  return Array.from({ length: n }, (_, i) => ({ de: i === 0 ? -1 : i / n + .03, a: i === n - 1 ? 2 : (i + 1) / n - .03 }));
}
const opacidad = (p: number, f: { de: number; a: number }) => { const e = .05; return Math.max(0, Math.min(1, (p - f.de) / e, (f.a - p) / e)); };

export default function HeroScroll({ carpeta, fotogramas: N, fases, etiqueta, testid, alto = 4.2, aviso = 'Animación ilustrativa · no son precios reales' }: Props) {
  const zona = useRef<HTMLElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [p, setP] = useState(0);
  const [quieto, setQuieto] = useState(false);

  useEffect(() => {
    const reducir = window.matchMedia('(prefers-reduced-motion: reduce)');
    const vertical = window.matchMedia('(orientation: portrait)');
    let imgs: (HTMLImageElement | null)[] = [], listos: boolean[] = [];
    let dir: 'h' | 'v' = vertical.matches ? 'v' : 'h';
    // En móviles y tabletas la memoria es limitada (Safari cierra la página si se pasa): se cargan como mucho
    // 40 fotogramas, repartidos por toda la animación, y el lienzo se pinta a menor resolución.
    const tactil = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 900;
    const salto = tactil ? Math.max(1, Math.ceil((N - 1) / 39)) : 1;
    const usados = Array.from({ length: N }, (_, i) => i).filter((i) => i % salto === 0 || i === N - 1);
    let actual = -1, objetivo = 0, antes = 0, raf = 0, vivo = true, pintado = '';

    const cercano = (i: number) => { for (let d = 0; d < N; d++) { if (listos[i - d]) return i - d; if (listos[i + d]) return i + d; } return -1; };
    const pintar = (f: number) => {
      const c = lienzo.current; if (!c) return;
      const i0 = Math.min(N - 1, Math.floor(f / salto) * salto), i1 = Math.min(N - 1, i0 + salto), a = i1 > i0 ? Math.min(1, (f - i0) / (i1 - i0)) : 0;
      const k0 = listos[i0] ? i0 : cercano(i0); if (k0 < 0) return;
      const k1 = listos[i1] ? i1 : k0;
      const clave = `${k0}|${k1}|${a.toFixed(2)}|${c.clientWidth}x${c.clientHeight}`; if (clave === pintado) return; pintado = clave;
      const dpr = Math.min(tactil ? 1.5 : 2, window.devicePixelRatio || 1), w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      const g = c.getContext('2d'); if (!g) return;
      const dibuja = (img: HTMLImageElement) => {
        const s = Math.max(w / img.naturalWidth, h / img.naturalHeight), dw = img.naturalWidth * s, dh = img.naturalHeight * s;
        g.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      };
      g.globalAlpha = 1; g.fillStyle = '#071528'; g.fillRect(0, 0, w, h);
      dibuja(imgs[k0]!);
      if (k1 !== k0 && a > .01) { g.globalAlpha = a; dibuja(imgs[k1]!); g.globalAlpha = 1; }
    };

    const progreso = () => {
      const z = zona.current; if (!z) return 0;
      const r = z.getBoundingClientRect(), recorrido = z.offsetHeight - window.innerHeight;
      return recorrido > 0 ? Math.min(1, Math.max(0, -r.top / recorrido)) : 1;
    };
    // Bucle a la frecuencia de la pantalla (60 fps o más) mientras el progreso no alcance al scroll.
    const paso = (ahora: number) => {
      raf = 0; if (!vivo) return;
      const dt = antes ? Math.min(64, ahora - antes) : 16.7; antes = ahora;
      if (actual < 0) actual = objetivo;
      else actual += (objetivo - actual) * (1 - Math.pow(.78, dt / 16.7));
      if (Math.abs(objetivo - actual) < .0004) actual = objetivo;
      pintar(actual * (N - 1));
      setP(Math.round(actual * 1000) / 1000);
      if (actual !== objetivo) raf = requestAnimationFrame(paso); else antes = 0;
    };
    const mover = () => { objetivo = reducir.matches ? 1 : progreso(); if (!raf) raf = requestAnimationFrame(paso); };

    const cargar = (orden: number[]) => {
      for (const i of orden) {
        const img = new Image(); img.decoding = 'async'; img.src = ruta(carpeta, dir, i); imgs[i] = img;
        img.onload = () => { if (!vivo || imgs[i] !== img) return; listos[i] = true; pintado = ''; mover(); };
      }
    };
    const empezar = () => {
      imgs = new Array(N).fill(null); listos = new Array(N).fill(false); pintado = '';
      if (reducir.matches) { cargar([N - 1]); return; }
      // Primero el fotograma inicial y uno de cada 8 (para poder saltar), luego el resto.
      const primero = usados.filter((i, k) => k % 6 === 0 || i === N - 1);
      cargar(primero);
      const resto = usados.filter((i) => !primero.includes(i));
      setTimeout(() => vivo && cargar(resto), 400);
    };

    const alCambiarModo = () => { setQuieto(reducir.matches); empezar(); actual = -1; mover(); };
    const alGirar = () => { const d = vertical.matches ? 'v' : 'h'; if (d !== dir) { dir = d; empezar(); } mover(); };
    const alRedimensionar = () => { pintado = ''; mover(); };
    empezar();
    window.addEventListener('scroll', mover, { passive: true });
    window.addEventListener('resize', alRedimensionar);
    reducir.addEventListener('change', alCambiarModo);
    vertical.addEventListener('change', alGirar);
    raf = requestAnimationFrame((t) => { raf = 0; setQuieto(reducir.matches); mover(); paso(t); });
    return () => {
      vivo = false; if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', mover); window.removeEventListener('resize', alRedimensionar);
      reducir.removeEventListener('change', alCambiarModo); vertical.removeEventListener('change', alGirar);
    };
  }, [carpeta, N]);

  const T = tramos(fases.length);
  const o = T.map((f, i) => (quieto ? (i === 0 ? 1 : 0) : opacidad(p, f)));
  const estilo = (i: number) => ({ opacity: o[i], transform: `translateY(${(1 - o[i]) * 16}px)`, pointerEvents: o[i] > .5 ? 'auto' as const : 'none' as const });

  return (
    <section ref={zona} className="relative -mt-6 mx-[calc(50%-50vw)] bg-[#071528]" style={{ height: quieto ? '88svh' : `${alto * 100}svh` }} data-testid={testid} aria-label={etiqueta}>
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <canvas ref={lienzo} className="absolute inset-0 h-full w-full" aria-hidden="true" />
        {/* Velo para que el texto se lea sobre la animación */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#071528]/85 via-[#071528]/35 to-transparent max-md:bg-gradient-to-t max-md:from-[#071528]/90 max-md:via-[#071528]/45" aria-hidden="true" />
        <div className="relative mx-auto flex h-full max-w-7xl items-end px-6 pb-24 pt-24 text-white sm:px-10 md:items-center md:pb-10">
          <div className="relative w-full max-w-xl">
            {fases.map((f, i) => (
              <div key={i} className={i === 0 ? '' : 'absolute inset-x-0 bottom-0 md:bottom-auto md:top-1/2 md:-translate-y-1/2'} style={estilo(i)} aria-hidden={i > 0 && o[i] < .5 ? true : undefined}>{f}</div>
            ))}
          </div>
        </div>
        {!quieto && (
          <div className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 text-center text-xs font-semibold uppercase tracking-[0.25em] text-white/70" style={{ opacity: Math.max(0, 1 - p * 12) }} aria-hidden="true">
            Desliza<span className="mx-auto mt-2 block h-8 w-px animate-pulse bg-oro" />
          </div>
        )}
        {aviso && <p className="pointer-events-none absolute bottom-2 right-3 text-[10px] text-white/45">{aviso}</p>}
      </div>
    </section>
  );
}
