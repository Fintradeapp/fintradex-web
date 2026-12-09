import Link from 'next/link';
import { MATERIAL } from '@/lib/materiales';
import { biblioteca } from '@/lib/servidor/contenido';
import BibliotecaPrompts from '@/components/BibliotecaPrompts';

export const metadata = { title: 'Biblioteca de prompts', description: MATERIAL.prompts.descripcion };

export default function Prompts() {
  const b = biblioteca(), m = MATERIAL.prompts;
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <p className="text-sm"><Link className="enlace" href="/aprende">Aprende</Link> › {m.tipo}</p>
      <header className="rounded-xl bg-marino p-6 text-white sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-oro-claro">Biblioteca · FintradeX</p>
        <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{m.titulo}</h1>
        <div className="mt-3 h-1 w-12 bg-oro" />
        <p className="mt-4 text-sm text-slate-200">{m.descripcion}</p>
        <p className="mt-1 text-xs text-slate-300">{m.paginas} · versión {b.version}, {b.fecha}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link className="boton-oro" href="/aprende/curso-claude/c10">Cómo crear buenos prompts</Link>
          <a className="boton border-white/40 bg-transparent text-white hover:bg-white/10" href={m.pdf} download>Descargar PDF</a>
        </div>
      </header>
      <div className="rounded-lg border-l-4 border-oro bg-white p-4 text-sm">
        Claude analiza lo que tú le aportas (capturas, CSV, documentos): no ve el mercado en tiempo real ni sabe qué hará el precio. Indica siempre si tus datos son reales, retrasados, históricos o simulados, y comprueba cada cifra antes de usarla. Ningún prompt sirve para decidir por ti qué comprar o vender.
      </div>
      <BibliotecaPrompts categorias={b.categorias} />
    </div>
  );
}
