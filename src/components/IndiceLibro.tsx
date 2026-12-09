// Índice de un libro, agrupado por partes (preliminares, partes, anexos).
import Link from 'next/link';
import { esMuestra, type Entrada, type IdLibro } from '@/lib/materiales';

export function grupos(ind: Entrada[], libro: IdLibro) {
  const out: { nombre: string; entradas: Entrada[] }[] = [];
  for (const e of ind) {
    const nombre = e.tipo === 'front' ? 'Antes de empezar' : e.tipo === 'annex' ? 'Anexos' : e.parte ?? (libro === 'casos' ? (e.tipo === 'caso' ? 'Casos' : 'Método y plantilla') : 'Contenido');
    const g = out[out.length - 1];
    if (g && g.nombre === nombre) g.entradas.push(e); else out.push({ nombre, entradas: [e] });
  }
  return out;
}

export default function IndiceLibro({ libro, indice, actual }: { libro: IdLibro; indice: Entrada[]; actual?: string }) {
  return (
    <nav aria-label="Índice" className="space-y-4 text-sm">
      {grupos(indice, libro).map((g) => (
        <div key={g.nombre + g.entradas[0].id}>
          <p className="mb-1 text-[11px] font-bold uppercase tracking-widest text-oro-oscuro">{g.nombre}</p>
          <ol className="space-y-0.5">
            {g.entradas.map((e) => (
              <li key={e.id}>
                <Link href={`/aprende/${libro}/${e.id}`} aria-current={e.id === actual ? 'page' : undefined}
                  className={`flex gap-2 rounded px-2 py-1 leading-snug hover:bg-niebla ${e.id === actual ? 'bg-marino font-semibold text-white hover:bg-marino' : 'text-marino'}`}>
                  {e.num && <span className={`w-6 shrink-0 tabular-nums ${e.id === actual ? 'text-oro' : 'text-oro-oscuro'}`}>{e.num}</span>}
                  <span>{e.titulo}</span>
                  {esMuestra(libro, e.id) && <span className={`ml-auto shrink-0 self-start rounded-full px-1.5 text-[10px] font-semibold uppercase tracking-wide ${e.id === actual ? 'bg-oro text-marino' : 'bg-oro-claro text-marino'}`}>Muestra</span>}
                </Link>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </nav>
  );
}
