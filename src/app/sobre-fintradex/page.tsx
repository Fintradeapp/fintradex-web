import { metaPagina } from '@/lib/seo';
import Link from 'next/link';
import { ESTADO_PACK } from '@/lib/venta';
import { Titular } from '@/components/Legal';
export const metadata = metaPagina('/sobre-fintradex', 'Sobre FintradeX', 'Qué es FintradeX, qué es gratis, qué es de pago, de dónde salen los datos y qué no hacemos.');
export default function Sobre() {
  return (
    <article className="tarjeta mx-auto max-w-3xl space-y-4 text-sm leading-relaxed [&_h2]:mt-6 [&_h2]:text-base [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc">
      <h1 className="titulo">Sobre FintradeX</h1>
      <p>FintradeX es una plataforma educativa en español para aprender cómo funcionan los mercados financieros practicando con <strong>dinero virtual</strong>. Nadie arriesga dinero real en FintradeX.</p>
      <h2>Qué es gratis</h2>
      <ul>
        <li>El simulador de bolsa, con el capital virtual que elijas (de 500 a 100.000 € o $).</li>
        <li>Los retos entre amigos o en clase, los rankings y los foros.</li>
        <li>El radar de noticias de fuentes oficiales y la guía rápida y el glosario de Aprende.</li>
        <li>Las secciones de muestra de los materiales y el PDF «Antes de abrir una operación», con una cuenta gratuita.</li>
      </ul>
      <h2>Qué es de pago</h2>
      <p>Solo el <Link className="enlace" href="/pack">pack de materiales</Link> (ebook, curso de Claude, biblioteca de prompts y casos prácticos), que {ESTADO_PACK}. Su precio se mostrará en la página del pack antes de cualquier compra. No hay suscripciones ni cobros dentro del simulador.</p>
      <h2>De dónde salen los datos</h2>
      <p>Los precios del simulador son <strong>simulados</strong> y las empresas e índices son ficticios, salvo los marcados como «Real»: los cambios de divisas de referencia del Banco Central Europeo (cierre diario). Los paneles de TradingView de «Mercado real» muestran datos de TradingView y solo se cargan si los activas.</p>
      <h2>Qué no hacemos</h2>
      <ul>
        <li>No somos un bróker ni una empresa de servicios de inversión: no abrimos cuentas reales ni enviamos órdenes a ningún mercado.</li>
        <li>No damos asesoramiento financiero, recomendaciones personalizadas ni señales de trading.</li>
        <li>No prometemos ganancias. Lo que practiques aquí no garantiza resultados con dinero real.</li>
        <li>No pedimos datos bancarios ni credenciales de brókeres.</li>
      </ul>
      <h2>Quién está detrás</h2>
      <p><Titular />.</p>
      <p>¿Dudas? Escríbenos desde la página de <Link className="enlace" href="/contacto">contacto</Link>. Lee también el <Link className="enlace" href="/legal/riesgos">aviso de riesgos</Link>.</p>
    </article>
  );
}
