// Imagen ilustrativa de cada noticia del Radar: ilustraciones 3D propias de FintradeX (renderizadas por FintradeX,
// sin fotos de terceros), tres por sección. La variante depende del id de la noticia, así que siempre es la misma.
// No representan datos reales ni la noticia concreta: se marcan como «Imagen ilustrativa».
import type { Seccion } from '@/lib/radar/fuentes';

const VARIANTES = 3;
const SECCIONES: Seccion[] = ['bancos_centrales', 'bolsa', 'economia', 'forex', 'cripto', 'empresas', 'materias_primas', 'tecnologia'];

/** Número estable a partir de un texto (FNV-1a). */
function hash(texto: string) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export const rutaIlustracion = (id: string, seccion: Seccion) =>
  `/radar/ilustraciones/${SECCIONES.includes(seccion) ? seccion : 'economia'}-${(hash(id) % VARIANTES) + 1}.webp`;

export default function ImagenNoticia({ id, seccion, organismo, destacada = false }: { id: string; seccion: Seccion; organismo: string; destacada?: boolean }) {
  return (
    <div className={`relative overflow-hidden bg-[#071528] ${destacada ? 'aspect-[21/9]' : 'aspect-[16/9]'}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- imagen estática propia, ya optimizada en WebP */}
      <img src={rutaIlustracion(id, seccion)} alt={`Imagen ilustrativa: ${organismo}`} loading="lazy" decoding="async" width={800} height={450}
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#071528]/85 via-transparent to-transparent" aria-hidden="true" />
      <p className="absolute bottom-3 left-4 right-4 truncate text-[11px] font-medium uppercase tracking-[0.2em] text-white/85">{organismo}</p>
      <span className="absolute right-2 top-2 rounded-sm bg-black/35 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-white/75">Imagen ilustrativa</span>
    </div>
  );
}
