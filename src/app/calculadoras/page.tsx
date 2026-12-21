import Link from 'next/link';
import CineSeccion from '@/components/CineSeccion';
import { metaPagina } from '@/lib/seo';
import { CalculadoraInteres, CalculadoraDividendos } from '@/components/Calculadoras';

export const metadata = metaPagina('/calculadoras', 'Calculadoras de interés compuesto y dividendos',
  'Calcula gratis cómo crece tu dinero con el interés compuesto frente al banco y cuánto cobrarías en dividendos, con reinversión y aportaciones mensuales. Simulación educativa.');

export default function Calculadoras() {
  return (
    <>
    <CineSeccion ruta="/calculadoras" />
    <div className="space-y-8">
      <header className="rounded-md bg-marino px-5 py-8 text-white sm:px-8">
        <p className="text-xs font-bold uppercase tracking-widest text-oro">Herramientas gratis</p>
        <h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl">Calculadoras para <span className="text-oro">entender tu dinero</span></h1>
        <p className="mt-3 max-w-2xl text-white/85">Cambia las cifras y mira el resultado al instante. Son simulaciones educativas con supuestos sencillos: sirven para entender cómo funcionan las cosas, no para predecir lo que va a pasar.</p>
        <nav className="mt-5 flex flex-wrap gap-2" aria-label="Calculadoras">
          <a href="#interes" className="boton-oro">Interés compuesto</a>
          <a href="#dividendos" className="rounded-sm border border-white/30 px-4 py-2 text-sm font-semibold hover:border-oro hover:text-oro">Dividendos</a>
        </nav>
      </header>

      <section id="interes" className="scroll-mt-20 space-y-4">
        <div className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-widest text-oro-oscuro">Concepto</p>
          <h2 className="text-3xl font-bold">El interés compuesto</h2>
          <p className="mt-2 text-texto-2">Es ganar intereses también sobre los intereses que ya has ganado. Con el tiempo, lo que suma el interés puede llegar a pesar más que lo que pones tú. Funciona igual a la inversa con las deudas.</p>
        </div>
        <CalculadoraInteres />
      </section>

      <section id="dividendos" className="scroll-mt-20 space-y-4 border-t border-linea pt-8">
        <div className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-widest text-oro-oscuro">Concepto</p>
          <h2 className="text-3xl font-bold">¿Qué es un dividendo?</h2>
          <p className="mt-2 text-texto-2">Es la parte del beneficio que una empresa decide repartir en dinero entre sus accionistas, normalmente una, dos o cuatro veces al año. No es obligatorio: la empresa puede subirlo, bajarlo o dejar de pagarlo.</p>
        </div>
        <CalculadoraDividendos />
      </section>

      <aside className="tarjeta flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm"><strong>¿Quieres ponerlo en práctica sin arriesgar tu dinero?</strong> Prueba tus ideas en el simulador con dinero virtual.</p>
        <Link href="/simulador" className="boton-primario">Ir al simulador</Link>
      </aside>
    </div>
    </>
  );
}
