'use client';
// Cabecera animada de cada apartado: una escena 3D propia que avanza al hacer scroll (mismo sistema que la portada),
// más corta para no retrasar el contenido de la página. Solo en la página principal de cada apartado.
import HeroScroll from './HeroScroll';

type Escena = { carpeta: string; fotogramas?: number; alto?: number; eti: string; lema: string; texto: string; aviso?: string };

const ESCENAS: Record<string, Escena> = {
  '/simulador': { carpeta: 'velas', eti: 'Simulador', lema: 'Cada vela, una lección', texto: 'Opera con dinero virtual y revisa cada decisión con calma.' },
  '/mercados': { carpeta: 'globo', eti: 'Mercados', lema: 'Los mercados, de un vistazo', texto: 'Acciones, ETF, divisas y cripto del simulador. Precios simulados salvo los marcados como reales.' },
  '/mercado-real': { carpeta: 'campo', eti: 'Mercado real', lema: 'El mercado tal como es', texto: 'Cotizaciones reales para observar y aprender. Desde aquí no se opera.' },
  '/retos': { carpeta: 'podio', eti: 'Retos', lema: 'Compite sin arriesgar', texto: 'Mismo capital virtual para todos y gana quien obtenga más rentabilidad.' },
  '/ranking': { carpeta: 'escalera', eti: 'Ranking', lema: 'Paso a paso', texto: 'Rentabilidad de cada cartera virtual sobre el capital aportado.' },
  '/comunidad': { carpeta: 'red', eti: 'Comunidad', lema: 'Aprender acompañado', texto: 'Operaciones virtuales de otros inversores, según la privacidad que elija cada uno.' },
  '/foros': { carpeta: 'red', eti: 'Opiniones', lema: 'Pregunta y comparte', texto: 'Comentarios de los inversores de FintradeX sobre los valores.' },
  '/radar': { carpeta: 'radar', eti: 'Radar', lema: 'Notas oficiales, al minuto', texto: 'Bancos centrales, supervisores y organismos oficiales, siempre con enlace al original.', aviso: 'Animación ilustrativa' },
  '/aprende': { carpeta: 'pack', fotogramas: 240, alto: 2.6, eti: 'Aprende', lema: 'Entiende antes de invertir', texto: 'Contenido educativo propio de FintradeX. No es asesoramiento financiero.', aviso: 'Animación ilustrativa' },
  '/calculadoras': { carpeta: 'monedas', eti: 'Calculadoras', lema: 'Haz números', texto: 'Simulaciones educativas con supuestos sencillos, no previsiones.', aviso: 'Animación ilustrativa' },
};

export default function CineSeccion({ ruta }: { ruta: string }) {
  const e = ESCENAS[ruta];
  if (!e) return null;
  return (
    <div className="mb-8">
      <HeroScroll key={ruta} carpeta={`/cine/${e.carpeta}`} fotogramas={e.fotogramas ?? 100} alto={e.alto ?? 1.7} etiqueta={e.eti} testid="cine-seccion" aviso={e.aviso}
        fases={[
          <div key="0">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-oro">{e.eti}</p>
            <p className="font-titulos mt-3 text-4xl text-white sm:text-6xl">{e.lema}</p>
            <p className="mt-4 max-w-md text-base text-white/75">{e.texto}</p>
          </div>,
        ]} />
    </div>
  );
}
