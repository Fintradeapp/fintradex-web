import { metaPagina } from '@/lib/seo';
import { ESTADO_PACK } from '@/lib/venta';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MATERIAL } from '@/lib/materiales';
import { esLibro, indice } from '@/lib/servidor/contenido';
import IndiceLibro from '@/components/IndiceLibro';
import { BotonPdf } from '@/components/MaterialesPrivados';

export const generateStaticParams = () => ['ebook', 'curso-claude', 'casos'].map((libro) => ({ libro }));
export async function generateMetadata({ params }: { params: Promise<{ libro: string }> }) {
  const { libro } = await params;
  return esLibro(libro) ? metaPagina(`/aprende/${libro}`, MATERIAL[libro].titulo, MATERIAL[libro].descripcion) : {};
}

export default async function Portada({ params }: { params: Promise<{ libro: string }> }) {
  const { libro } = await params;
  if (!esLibro(libro)) notFound();
  const m = MATERIAL[libro], ind = indice(libro);
  const primero = ind.find((e) => e.tipo !== 'front') ?? ind[0];
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <p className="text-sm"><Link className="enlace" href="/aprende">Aprende</Link> › {m.tipo}</p>
      <header className="overflow-hidden rounded-sm bg-marino p-6 text-white sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-oro-claro">{m.tipo} · FintradeX</p>
        <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{m.titulo}</h1>
        <div className="mt-3 h-1 w-12 bg-oro" />
        <p className="mt-4 text-sm text-slate-200">{m.descripcion}</p>
        <p className="mt-1 text-xs text-slate-300">{m.paginas} · {m.detalle}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link className="boton-oro" href={`/aprende/${libro}/${primero.id}`}>Empezar a leer</Link>
          <BotonPdf material={m} className="boton border-white/40 bg-transparent text-white hover:bg-white/10" />
        </div>
      </header>
      <section className="tarjeta"><h2 className="subtitulo mb-3">Índice</h2><IndiceLibro libro={libro} indice={ind} /></section>
      <p className="text-xs text-texto-2">El índice es público. Las secciones marcadas como «Muestra» se leen con una cuenta gratuita; el resto y el PDF forman parte del pack de materiales, que {ESTADO_PACK}. Material educativo de FintradeX. No es asesoramiento financiero. Los ejemplos con datos simulados o ficticios lo indican expresamente.</p>
    </div>
  );
}
