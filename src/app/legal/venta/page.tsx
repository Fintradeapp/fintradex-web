import Link from 'next/link';
import { PaginaLegal, Titular } from '@/components/Legal';
import { TITULAR } from '@/lib/legal';
export const metadata = { title: 'Condiciones de venta y devoluciones' };
export default function Venta() {
  return (
    <PaginaLegal titulo="Condiciones de venta y devoluciones">
      <p className="rounded-lg border border-linea bg-niebla p-3 text-xs"><strong>Estado:</strong> el pack de materiales todavía no está a la venta. Estas condiciones se aplicarán cuando se abra la venta y pueden cambiar antes de esa fecha.</p>
      <h2>1. Quién vende</h2>
      <p><Titular />. Si la compra se hace a través de una plataforma de pago que actúa como vendedor registrado (merchant of record), esa plataforma es quien te cobra, te emite la factura y declara los impuestos, y sus propias condiciones se aplican también al pago. La página de compra indica siempre qué plataforma se usa.</p>
      <h2>2. Qué compras</h2>
      <p>Contenido digital educativo en español, sin soporte material: los PDF del pack de materiales (ebook «Trading desde cero», curso «Claude para trading», biblioteca de prompts y casos prácticos) y el acceso a su lectura completa en la web de FintradeX con la cuenta asociada al correo de la compra. La descripción y el número de páginas de cada material están en la <Link className="enlace" href="/pack">página del pack</Link>. No incluye asesoramiento financiero, señales de trading ni conexión con brókeres.</p>
      <h2>3. Precio y pago</h2>
      <p>El precio es el que aparece en la página de compra en el momento de pagar, con los impuestos incluidos. Es un pago único, sin suscripción ni renovaciones.</p>
      <h2>4. Entrega</h2>
      <p>Tras el pago recibes por correo el enlace de descarga. El acceso a la lectura completa en la web se activa para la cuenta de FintradeX con el mismo correo; si usas otro, escríbenos a {TITULAR.email}.</p>
      <h2>5. Derecho de desistimiento</h2>
      <p>Al tratarse de contenido digital sin soporte material, antes de pagar te pediremos que aceptes expresamente que la entrega empiece de inmediato y que reconozcas que, por ello, pierdes el derecho de desistimiento de 14 días (art. 103.m del texto refundido de la Ley General para la Defensa de los Consumidores y Usuarios).</p>
      <h2>6. Garantía voluntaria de devolución</h2>
      <p>Aun así, si el pack no te resulta útil, puedes pedir la devolución del importe en los 14 días naturales siguientes a la compra escribiendo a {TITULAR.email} con el correo usado en la compra. No hace falta que des un motivo. Devolveremos el importe por el mismo medio de pago y retiraremos el acceso a la lectura completa. Esta garantía es voluntaria y no limita tus derechos legales.</p>
      <h2>7. Conformidad</h2>
      <p>Si algún archivo no se descarga, está dañado o no corresponde con la descripción, escríbenos y lo corregiremos o te devolveremos el importe, conforme a la normativa de consumidores. Las correcciones de erratas de cada material se publican sin coste para quien lo compró.</p>
      <h2>8. Licencia de uso</h2>
      <p>Los materiales son obra protegida por derechos de autor. La compra te da una licencia personal e intransferible para leerlos e imprimirlos para tu uso. No está permitido revenderlos, compartir los archivos ni publicarlos, total o parcialmente, sin autorización por escrito.</p>
      <h2>9. Contenido educativo</h2>
      <p>Los materiales tienen fines formativos y no son asesoramiento financiero. Lee el <Link className="enlace" href="/legal/riesgos">aviso de riesgos</Link>.</p>
      <h2>10. Reclamaciones y ley aplicable</h2>
      <p>Puedes escribirnos a {TITULAR.email}; te responderemos en el plazo máximo de un mes. Estas condiciones se rigen por la ley española. Si eres consumidor, puedes acudir a los tribunales de tu domicilio y a los servicios de consumo de tu comunidad autónoma.</p>
    </PaginaLegal>
  );
}
