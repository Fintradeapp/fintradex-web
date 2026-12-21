// Imagen ilustrativa de cada noticia del Radar, dibujada por FintradeX (SVG propio, sin fotos de terceros).
// Depende solo de la sección, del organismo y del id de la noticia: no representa datos reales.
import type { Seccion } from '@/lib/radar/fuentes';

const ORO = '#C9A227';

/** Número pseudoaleatorio estable a partir de un texto (la misma noticia siempre da la misma imagen). */
function semilla(texto: string) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}

// Iconos de línea (trazo dorado) centrados en 0,0, de unos 80 px.
const ICONOS: Record<Seccion, React.ReactNode> = {
  bancos_centrales: <g><path d="M-40 -12 L0 -38 L40 -12 Z" /><path d="M-36 -8 H36 M-36 30 H36 M-42 38 H42" /><path d="M-26 -4 V26 M-9 -4 V26 M9 -4 V26 M26 -4 V26" /></g>,
  bolsa: <g><path d="M-30 -20 V24 M0 -34 V14 M30 -14 V34" /><rect x="-36" y="-10" width="12" height="24" /><rect x="-6" y="-26" width="12" height="28" /><rect x="24" y="-4" width="12" height="26" /></g>,
  economia: <g><path d="M-40 34 H40" /><rect x="-34" y="8" width="14" height="26" /><rect x="-12" y="-6" width="14" height="40" /><rect x="10" y="-22" width="14" height="56" /><path d="M-38 -4 L-14 -18 L6 -10 L36 -36 M26 -36 H36 V-26" /></g>,
  forex: <g><circle cx="-16" cy="-8" r="22" /><circle cx="16" cy="10" r="22" /><path d="M-26 -14 H-8 M-26 -2 H-8 M-6 -20 Q-18 -24 -22 -8 Q-18 8 -6 4" /><path d="M16 -6 V26 M24 0 Q16 -6 9 2 Q14 10 22 12 Q26 20 14 22" /></g>,
  cripto: <g><path d="M0 -38 L33 -19 V19 L0 38 L-33 19 V-19 Z" /><path d="M0 -38 V0 M33 19 L0 0 L-33 19" /><circle cx="0" cy="0" r="5" /></g>,
  empresas: <g><rect x="-34" y="-30" width="34" height="66" /><rect x="0" y="-8" width="34" height="44" /><path d="M-26 -20 H-8 M-26 -8 H-8 M-26 4 H-8 M-26 16 H-8 M8 2 H26 M8 14 H26" /></g>,
  materias_primas: <g><path d="M-38 30 L-26 4 H26 L38 30 Z" /><path d="M-20 4 L-12 -18 H12 L20 4" /><path d="M-6 -18 L-2 -30 H8" /></g>,
  tecnologia: <g><rect x="-24" y="-24" width="48" height="48" /><rect x="-12" y="-12" width="24" height="24" /><path d="M-14 -24 V-36 M0 -24 V-36 M14 -24 V-36 M-14 24 V36 M0 24 V36 M14 24 V36 M-24 -14 H-36 M-24 0 H-36 M-24 14 H-36 M24 -14 H36 M24 0 H36 M24 14 H36" /></g>,
};

export default function ImagenNoticia({ id, seccion, organismo, destacada = false }: { id: string; seccion: Seccion; organismo: string; destacada?: boolean }) {
  const r = semilla(id);
  // Línea de fondo tipo gráfico, distinta en cada noticia.
  const alturas: number[] = [];
  for (let i = 0; i < 17; i++) alturas.push(Math.min(190, Math.max(40, (alturas[i - 1] ?? 120 + r() * 40) + (r() - .48) * 34)));
  const puntos = alturas.map((v, i) => `${i * 25},${v.toFixed(1)}`).join(' ');
  const giro = (r() - .5) * 10;
  const gid = `g${id.replace(/\W/g, '').slice(-12)}`;
  return (
    <div className={`relative overflow-hidden bg-[#0B1F3A] ${destacada ? 'aspect-[21/9]' : 'aspect-[16/9]'}`}>
      <svg viewBox="0 0 400 225" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" role="img" aria-label={`Imagen ilustrativa: ${organismo}`}>
        <defs>
          <radialGradient id={gid} cx="72%" cy="40%" r="75%"><stop offset="0" stopColor="#163563" /><stop offset="1" stopColor="#071528" /></radialGradient>
        </defs>
        <rect width="400" height="225" fill={`url(#${gid})`} />
        <g stroke="#ffffff" strokeOpacity=".05">{[45, 90, 135, 180].map((v) => <path key={v} d={`M0 ${v} H400`} />)}</g>
        <polyline points={puntos} fill="none" stroke={ORO} strokeOpacity=".35" strokeWidth="1.5" />
        <g transform={`translate(300 100) rotate(${giro.toFixed(1)}) scale(1.05)`} fill="none" stroke={ORO} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">{ICONOS[seccion] ?? ICONOS.economia}</g>
        <text x="20" y="200" fill="#ffffff" fillOpacity=".85" fontSize="12" fontFamily="Montserrat, sans-serif" letterSpacing="2">{organismo.toUpperCase().slice(0, 40)}</text>
      </svg>
      <span className="absolute right-2 top-2 rounded-sm bg-black/30 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-white/70">Imagen ilustrativa</span>
    </div>
  );
}
