'use client';
import { useEffect, useLayoutEffect, useState } from 'react';
import Mascota, { NOMBRE_IA, type Animo } from './Mascota';

const PASOS: { sel?: string; titulo: string; texto: string; animo?: Animo }[] = [
  { animo: 'feliz', titulo: `¡Hola! Soy ${NOMBRE_IA}`, texto: 'Te enseño el simulador en un minuto. Aquí inviertes con dinero virtual (en tu cuenta principal, el capital que elegiste, de 500 a 100.000 € o $; en los retos, el que elija quien lo crea): nada de lo que hagas afecta a dinero real.' },
  { sel: 'cuenta', titulo: 'Tu cuenta virtual', texto: 'Valoración, rentabilidad, capital disponible, lo invertido, la garantía de los CFD y las comisiones pagadas. Pasa el ratón por cada dato para ver qué significa.' },
  { sel: 'buscador', titulo: 'Elige un valor', texto: 'Busca por nombre o filtra por mercado: acciones de 12 países, índices, divisas, materias primas y criptomonedas. Las empresas son ficticias y los precios, simulados.' },
  { sel: 'grafico', titulo: 'El gráfico', texto: 'Elige el periodo (de 1 día a 5 años) y añade indicadores: medias, Bollinger, RSI, MACD, estocástico, ATR o volumen.' },
  { sel: 'orden', titulo: 'Lanza una orden', animo: 'alerta', texto: 'Compra o vende a mercado o con una condición, añade stop loss y stop profit, y revisa el desglose (importe, comisión, garantía y riesgo) antes de confirmar.' },
  { sel: 'pestanas', titulo: 'Tu cartera', texto: 'Aquí ves tus posiciones con su resultado, las órdenes en cola y tus valores en seguimiento. Puedes cerrar o cambiar los stops cuando quieras.' },
  { sel: 'menu', titulo: 'Compite y aprende', animo: 'pensando', texto: 'Crea retos contra tus amigos, mira el ranking, opina en los foros y pídeme un análisis en «FindiX AI». No te diré qué comprar: te ayudo a decidir mejor tú.' },
  { animo: 'feliz', titulo: '¡A practicar!', texto: 'Prueba tu primera operación con un stop loss y arriesgando un 1 %. Puedes repetir este tutorial con el botón «?».' },
];

function posicion(r: DOMRect | null) {
  if (!r) return null;
  const W = window.innerWidth, H = window.innerHeight, ancho = Math.min(380, W - 20), alto = 250, m = 12;
  const izq = Math.min(Math.max(10, r.left), W - ancho - 10);
  if (r.bottom + alto + m < H) return { top: r.bottom + m, left: izq, width: ancho };
  if (r.top - alto - m > 0) return { top: r.top - alto - m, left: izq, width: ancho };
  const top = Math.min(Math.max(10, r.top), H - alto - 10);
  if (r.left - ancho - m > 0) return { top, left: r.left - ancho - m, width: ancho };
  if (r.right + ancho + m < W) return { top, left: r.right + m, width: ancho };
  return { top: H - alto - 10, left: (W - ancho) / 2, width: ancho };
}

export default function Tutorial({ cerrar }: { cerrar: () => void }) {
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const paso = PASOS[i];
  const siguiente = () => (i < PASOS.length - 1 ? setI(i + 1) : cerrar());
  useLayoutEffect(() => {
    const el = paso.sel ? document.querySelector(`[data-tour="${paso.sel}"]`) : null;
    if (!el) { setRect(null); return; }
    el.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
    const medir = () => setRect(el.getBoundingClientRect());
    medir();
    window.addEventListener('resize', medir); window.addEventListener('scroll', medir, true);
    return () => { window.removeEventListener('resize', medir); window.removeEventListener('scroll', medir, true); };
  }, [i, paso.sel]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') cerrar(); if (e.key === 'ArrowRight') siguiente(); if (e.key === 'ArrowLeft') setI((x) => Math.max(0, x - 1)); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  const m = 6, pos = posicion(rect);
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="tut-titulo" data-testid="tutorial">
      {rect ? <div className="pointer-events-none fixed rounded-xl ring-4 ring-oro" style={{ top: rect.top - m, left: rect.left - m, width: rect.width + 2 * m, height: rect.height + 2 * m, boxShadow: '0 0 0 9999px rgba(11,31,58,.6)' }} />
        : <div className="fixed inset-0 bg-marino/60" />}
      <div className={`fixed rounded-2xl border-t-4 border-oro bg-white p-4 shadow-2xl ${pos ? '' : 'left-1/2 top-1/2 w-[min(400px,92vw)] -translate-x-1/2 -translate-y-1/2'}`} style={pos ?? undefined}>
        <div className="flex items-center gap-3"><Mascota tam={56} animo={paso.animo ?? 'normal'} /><div><p className="text-xs font-bold text-oro">{NOMBRE_IA}</p><h3 id="tut-titulo" className="font-bold">{paso.titulo}</h3></div></div>
        <p className="mt-2 text-sm">{paso.texto}</p>
        <div className="mt-3 flex items-center gap-2">
          <span className="flex gap-1" aria-label={`Paso ${i + 1} de ${PASOS.length}`}>{PASOS.map((_, j) => <i key={j} className={`h-1.5 w-1.5 rounded-full ${j === i ? 'bg-oro' : 'bg-linea'}`} />)}</span>
          <button className="ml-auto text-sm font-semibold text-texto-2 underline" onClick={cerrar} data-testid="tut-saltar">Saltar</button>
          {i > 0 && <button className="boton" onClick={() => setI(i - 1)}>Anterior</button>}
          <button className="boton-primario" onClick={siguiente} autoFocus data-testid="tut-siguiente">{i < PASOS.length - 1 ? 'Siguiente' : 'Empezar'}</button>
        </div>
      </div>
    </div>
  );
}
