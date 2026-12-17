// Cabecera con las portadas de los cuatro materiales. Sin precios: el producto principal es el simulador gratuito.
import Image from 'next/image';
import Link from 'next/link';
import portadas from '../../public/materiales/portadas-pack.webp';

const ALT = 'Portadas de los cuatro materiales de FintradeX: Casos prácticos de análisis de mercado, Biblioteca de prompts, Claude para trading y Trading desde cero';

export default function BannerMateriales({ compacta = false }: { compacta?: boolean }) {
  if (compacta) {
    return (
      <Link href="/pack" className="group flex items-center gap-4 overflow-hidden rounded-xl bg-marino pr-4 text-white" data-testid="banner-materiales">
        <Image src={portadas} alt={ALT} className="h-16 w-auto flex-none sm:h-20" sizes="140px" />
        <span className="min-w-0 flex-1 py-2 text-sm">
          <span className="block text-[10px] font-bold uppercase tracking-[0.25em] text-oro">Materiales FintradeX</span>
          <span className="block truncate font-semibold">Ebook, curso de Claude, prompts y casos prácticos</span>
        </span>
        <span className="hidden flex-none text-sm font-semibold text-oro group-hover:underline sm:inline">Ver los materiales →</span>
      </Link>
    );
  }
  return (
    <section className="grid items-center gap-6 overflow-hidden rounded-3xl bg-marino px-6 py-8 text-white sm:px-12 md:grid-cols-[1fr_1.2fr]" aria-labelledby="banner-materiales" data-testid="banner-materiales">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-oro">Materiales FintradeX</p>
        <h2 id="banner-materiales" className="mt-2 text-2xl font-bold sm:text-3xl">Estudia el método y practícalo en el simulador</h2>
        <p className="mt-3 text-white/80">Un ebook, un curso para usar Claude como apoyo de estudio, una biblioteca de prompts y un libro de casos resueltos. Lee las muestras gratis con tu cuenta.</p>
        <Link href="/pack" className="boton-oro mt-5 inline-block">Ver los materiales</Link>
      </div>
      <Image src={portadas} alt={ALT} className="h-auto w-full" sizes="(min-width: 768px) 560px, 100vw" />
    </section>
  );
}
