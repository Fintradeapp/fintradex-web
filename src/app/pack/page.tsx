import { metaPagina } from '@/lib/seo';
import Link from 'next/link';
import { MATERIALES, MUESTRA, RECURSO_GRATIS } from '@/lib/materiales';
import { ListaEspera, DescargaRecurso, BotonCompra, BotonCompraLibro } from '@/components/Pack';
import { VENTA } from '@/lib/venta';

export const metadata = metaPagina('/pack', 'Pack de materiales', VENTA.abierta
  ? `Ebook, curso de Claude, biblioteca de prompts y casos prácticos de FintradeX. Pack completo por ${VENTA.precio}${VENTA.precioLibro ? ` o cada material por ${VENTA.precioLibro}` : ''}, pago único.`
  : 'Ebook, curso de Claude, biblioteca de prompts y casos prácticos de FintradeX. Todavía no está a la venta: apúntate a la lista de espera.');

// Páginas de cada PDF, comprobadas en los archivos generados.
const PAGINAS_PDF: Record<string, number> = { ebook: 91, 'curso-claude': 35, prompts: 53, casos: 15 };
const muestra = (id: string) => (id === 'prompts' ? '/aprende/prompts' : `/aprende/${id}/${MUESTRA[id as keyof typeof MUESTRA].at(-1)}`);

export default function Pack() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="rounded-2xl bg-marino px-6 py-10 text-white sm:px-10">
        <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-oro">Pack de materiales FintradeX</p>
        <h1 className="mt-2 text-3xl font-bold">Aprende el proceso antes de arriesgar dinero</h1>
        <p className="mt-3 max-w-2xl text-white/85">Cuatro materiales en español para estudiar los mercados con método y practicarlo después en el simulador con dinero virtual: un ebook, un curso para usar Claude como apoyo de estudio, una biblioteca de prompts y un libro de casos resueltos.</p>
        {VENTA.abierta
          ? <BotonCompra />
          : <p className="mt-5 inline-block rounded-lg border border-oro px-3 py-1.5 text-sm font-semibold text-oro" data-testid="pack-no-venta">Todavía no está a la venta. El precio se anunciará al abrir la venta.</p>}
      </header>

      <section aria-labelledby="incluye" className="space-y-3">
        <h2 id="incluye" className="subtitulo">Qué incluye</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {MATERIALES.map((m) => (
            <article key={m.id} className="flex flex-col rounded-xl border border-linea bg-white p-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-oro-oscuro">{m.tipo}</p>
              <h3 className="mt-1 text-lg font-bold text-marino">{m.titulo}</h3>
              <p className="mt-2 flex-1 text-sm">{m.descripcion}</p>
              <p className="mt-2 text-xs text-texto-2">{m.paginas} · PDF de {PAGINAS_PDF[m.id]} páginas</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link className="boton" href={muestra(m.id)}>{m.id === 'prompts' ? 'Ver el índice' : 'Leer una muestra'}</Link>
                <BotonCompraLibro id={m.id} titulo={m.titulo} />
              </div>
            </article>
          ))}
        </div>
        <p className="text-xs text-texto-2">Los índices son públicos y las muestras se leen con una cuenta gratuita. El simulador, los retos y el radar de noticias siguen siendo gratis.</p>
      </section>

      <section aria-labelledby="no-es" className="tarjeta space-y-2">
        <h2 id="no-es" className="subtitulo">Qué no es</h2>
        <ul className="ml-5 list-disc space-y-1 text-sm">
          <li>No es asesoramiento financiero ni contiene recomendaciones personalizadas de compra o venta.</li>
          <li>No vende señales ni promete ganancias. Los ejemplos y casos usan datos ficticios o simulados.</li>
          <li>No conecta con ningún bróker ni opera con dinero real.</li>
        </ul>
      </section>

      <section aria-labelledby="gratis" className="rounded-xl border border-oro bg-white p-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-oro-oscuro">Recurso gratuito · {RECURSO_GRATIS.paginas}</p>
        <h2 id="gratis" className="mt-1 text-xl font-bold text-marino">{RECURSO_GRATIS.titulo}</h2>
        <p className="mb-4 mt-2 text-sm">{RECURSO_GRATIS.descripcion}</p>
        <DescargaRecurso />
      </section>

      <section aria-labelledby="lista" className="tarjeta space-y-3">
        <h2 id="lista" className="subtitulo">Lista de espera</h2>
        <p className="text-sm">{VENTA.abierta ? 'La venta ya está abierta. Si te apuntaste, puedes darte de baja aquí.' : 'Apúntate y te avisaremos por correo cuando abra la venta. Solo usaremos tu correo para eso; no lo cedemos a nadie.'}</p>
        <ListaEspera />
      </section>

      <p className="text-xs text-texto-2">
        Antes de comprar, lee las <Link className="enlace" href="/legal/venta">condiciones de venta y devoluciones</Link> y el <Link className="enlace" href="/legal/riesgos">aviso de riesgos</Link>. Operar en los mercados, y en especial con productos apalancados como los CFD, puede suponer la pérdida de todo el capital invertido.
      </p>
    </div>
  );
}
