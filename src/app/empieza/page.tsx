import { metaPagina } from '@/lib/seo';
import Link from 'next/link';
import { RECURSO_GRATIS } from '@/lib/materiales';
export const metadata = metaPagina('/empieza', 'Aprende a invertir sin arriesgar dinero', 'Simulador de bolsa gratuito con dinero virtual, retos con amigos y un PDF gratis para practicar con método. Contenido educativo, sin dinero real.');
const PASOS: [string, string][] = [
  ['Crea tu cuenta gratis', 'Solo necesitas un correo. Sin tarjeta y sin datos bancarios.'],
  ['Elige tu capital virtual', 'De 500 a 100.000 € o $. Es dinero de práctica: no se puede ingresar ni retirar dinero real.'],
  ['Practica con método', 'Compra y vende, usa stop loss y revisa tus estadísticas. Descarga gratis la checklist antes de cada operación.'],
];
export default function Empieza() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="rounded-2xl bg-marino px-6 py-10 text-white sm:px-10">
        <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-oro">Simulador educativo gratuito</p>
        <h1 className="mt-2 text-3xl font-bold">Aprende cómo funciona la bolsa sin arriesgar tu dinero</h1>
        <p className="mt-3 max-w-2xl text-white/85">FintradeX es un simulador de bolsa en español con dinero virtual. Practicas comprar y vender, gestionar el riesgo y analizar tus resultados, y compites en retos con amigos. Todo gratis.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/registro" className="boton-oro text-base">Crear cuenta gratis</Link>
          <Link href="/sobre-fintradex" className="rounded-lg border border-white/40 px-4 py-2 font-semibold hover:border-oro hover:text-oro">Qué es FintradeX</Link>
        </div>
        <p className="mt-4 text-xs text-white/70">Precio: 0 €. Sin suscripción. Los precios del simulador son simulados salvo que se indique lo contrario.</p>
      </section>
      <section className="grid gap-3 sm:grid-cols-3">
        {PASOS.map(([t, d], i) => (
          <div key={t} className="tarjeta">
            <p className="text-2xl font-bold text-oro">{i + 1}</p>
            <h2 className="subtitulo">{t}</h2>
            <p className="mt-1 text-sm text-texto-2">{d}</p>
          </div>
        ))}
      </section>
      <section className="tarjeta space-y-2">
        <h2 className="subtitulo">Qué puedes hacer</h2>
        <ul className="ml-5 list-disc space-y-1 text-sm">
          <li>Practicar con acciones de 12 mercados, índices, divisas, materias primas y criptomonedas, con precios simulados.</li>
          <li>Usar órdenes condicionales, stop loss y stop profit, como en una plataforma real.</li>
          <li>Ver tus estadísticas: tasa de acierto, caída máxima y evolución de tu cartera virtual.</li>
          <li>Crear retos con tus amigos o tu clase y seguirlos en un ranking privado.</li>
          <li>Leer las secciones de muestra de los materiales y la guía rápida del simulador.</li>
        </ul>
      </section>
      <section className="rounded-xl border border-oro bg-white p-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-oro-oscuro">Gratis con tu cuenta · {RECURSO_GRATIS.paginas}</p>
        <h2 className="mt-1 text-xl font-bold text-marino">{RECURSO_GRATIS.titulo}</h2>
        <p className="mt-2 text-sm">{RECURSO_GRATIS.descripcion}</p>
        <Link href="/pack#gratis" className="boton mt-4 inline-block">Ver el recurso gratuito</Link>
      </section>
      <section className="tarjeta space-y-2 text-sm">
        <h2 className="subtitulo">Antes de empezar</h2>
        <p>FintradeX es una herramienta educativa. No es un bróker, no da asesoramiento financiero ni señales de trading y no promete ganancias. Operar con dinero real en los mercados puede suponer la pérdida de todo el capital invertido. Lee el <Link className="enlace" href="/legal/riesgos">aviso de riesgos</Link>.</p>
        <p>¿Preguntas? <Link className="enlace" href="/contacto">Escríbenos</Link>.</p>
      </section>
    </div>
  );
}
