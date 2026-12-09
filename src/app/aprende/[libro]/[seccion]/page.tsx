import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MATERIAL } from '@/lib/materiales';
import { esLibro, indice, secciones } from '@/lib/servidor/contenido';
import IndiceLibro from '@/components/IndiceLibro';
import '../../libro.css';

export const generateStaticParams = () => (['ebook', 'curso-claude', 'casos'] as const).flatMap((libro) => secciones(libro).map((s) => ({ libro, seccion: s.id })));
export async function generateMetadata({ params }: { params: Promise<{ libro: string; seccion: string }> }) {
  const { libro, seccion } = await params;
  if (!esLibro(libro)) return {};
  const s = secciones(libro).find((x) => x.id === seccion);
  return s ? { title: `${s.titulo} · ${MATERIAL[libro].titulo}` } : {};
}

export default async function Lectura({ params }: { params: Promise<{ libro: string; seccion: string }> }) {
  const { libro, seccion } = await params;
  if (!esLibro(libro)) notFound();
  const todas = secciones(libro);
  const i = todas.findIndex((s) => s.id === seccion);
  if (i < 0) notFound();
  const s = todas[i], ant = todas[i - 1], sig = todas[i + 1], m = MATERIAL[libro], ind = indice(libro);
  const etiqueta = (x: typeof s) => (x.num ? `${libro === 'casos' ? 'Caso' : libro === 'ebook' ? 'Capítulo' : 'Lección'} ${Number(x.num)} · ` : '') + x.titulo;
  return (
    <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="hidden lg:block">
        <div className="sticky top-4 max-h-[calc(100vh-2rem)] overflow-y-auto rounded-xl border border-linea bg-white p-3">
          <Link href={`/aprende/${libro}`} className="mb-3 block border-b border-linea px-2 pb-3 font-bold text-marino">{m.titulo}</Link>
          <IndiceLibro libro={libro} indice={ind} actual={s.id} />
        </div>
      </aside>
      <div className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <p><Link className="enlace" href="/aprende">Aprende</Link> › <Link className="enlace" href={`/aprende/${libro}`}>{m.titulo}</Link></p>
          <a className="enlace" href={m.pdf} download>Descargar PDF</a>
        </div>
        <details className="rounded-xl border border-linea bg-white p-3 lg:hidden">
          <summary className="cursor-pointer font-semibold text-marino">Índice · {m.titulo}</summary>
          <div className="mt-3"><IndiceLibro libro={libro} indice={ind} actual={s.id} /></div>
        </details>
        <article className={`libro libro-${libro} rounded-xl border border-linea bg-white px-4 py-6 sm:px-10 sm:py-10`} data-testid="lectura" dangerouslySetInnerHTML={{ __html: s.html }} />
        <nav className="grid gap-2 sm:grid-cols-2" aria-label="Paginación">
          {ant ? <Link href={`/aprende/${libro}/${ant.id}`} className="tarjeta block hover:border-oro"><span className="text-xs text-texto-2">← Anterior</span><span className="block font-semibold text-marino">{etiqueta(ant)}</span></Link> : <span />}
          {sig ? <Link href={`/aprende/${libro}/${sig.id}`} className="tarjeta block text-right hover:border-oro"><span className="text-xs text-texto-2">Siguiente →</span><span className="block font-semibold text-marino">{etiqueta(sig)}</span></Link>
            : <Link href="/aprende" className="tarjeta block text-right hover:border-oro"><span className="text-xs text-texto-2">Has terminado</span><span className="block font-semibold text-marino">Volver a Aprende</span></Link>}
        </nav>
        <p className="text-xs text-texto-2">Material educativo de FintradeX. No es asesoramiento financiero ni una recomendación de inversión. Operar en mercados reales, sobre todo con apalancamiento, puede hacerte perder dinero.</p>
      </div>
    </div>
  );
}
