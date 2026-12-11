import { metaPagina } from '@/lib/seo';
import Link from 'next/link';
import FormularioContacto from '@/components/FormularioContacto';
import { Titular } from '@/components/Legal';
export const metadata = metaPagina('/contacto', 'Contacto', 'Escribe a FintradeX: dudas sobre el simulador, el pack de materiales, la privacidad o errores de la web.');
export default function Contacto() {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="titulo">Contacto</h1>
      <p className="text-sm">Escríbenos para cualquier duda sobre el simulador, el pack de materiales, tus datos o un error de la web. No damos asesoramiento financiero ni recomendaciones de inversión personalizadas.</p>
      <section className="tarjeta"><FormularioContacto /></section>
      <section className="tarjeta space-y-1 text-sm">
        <h2 className="subtitulo">Datos del titular</h2>
        <p><Titular />.</p>
        <p>Más información en el <Link className="enlace" href="/legal/aviso-legal">aviso legal</Link> y en <Link className="enlace" href="/sobre-fintradex">Sobre FintradeX</Link>.</p>
      </section>
    </div>
  );
}
