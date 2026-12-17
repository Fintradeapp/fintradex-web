import { metaPagina } from '@/lib/seo';
import { VENTA } from '@/lib/venta';
import Link from 'next/link';
import { PaginaLegal, Titular } from '@/components/Legal';
import { TITULAR } from '@/lib/legal';
export const metadata = metaPagina('/legal/venta', 'Condiciones de venta y devoluciones', 'Condiciones de venta y devoluciones de los materiales de pago de FintradeX.');
export default function Venta() {
  return (
    <PaginaLegal titulo="Condiciones de venta y devoluciones">
      {!VENTA.abierta && <p className="rounded-lg border border-linea bg-niebla p-3 text-xs"><strong>Estado:</strong> el pack de materiales todavía no está a la venta. Estas condiciones se aplicarán cuando se abra la venta y pueden cambiar antes de esa fecha.</p>}
      <h2>1. Quién vende</h2>
      <p><Titular />. Los pagos se gestionan con Stripe Managed Payments: Stripe, a través de su servicio Link, actúa como vendedor registrado (comerciante registrado) de la transacción. Cobra el IVA o el impuesto indirecto que corresponde a tu país, lo declara, te envía el recibo y la factura y atiende las incidencias del pago. En el extracto de tu tarjeta la compra aparece como «LINK.COM*». En la página de pago se aplican también las condiciones de pago de Stripe y Link.</p>
      <h2>2. Qué compras</h2>
      <p>Contenido digital educativo en español, sin soporte material: los PDF del pack de materiales (ebook «Trading desde cero», curso «Claude para trading», biblioteca de prompts y casos prácticos) y el acceso a su lectura completa en la web de FintradeX con la cuenta asociada al correo de la compra. Se venden juntos (el pack, con los cuatro materiales) o cada material por separado; cada compra da acceso solo a lo comprado. La descripción y el número de páginas de cada material están en la <Link className="enlace" href="/pack">página del pack</Link>. No incluye asesoramiento financiero, señales de trading ni conexión con brókeres.</p>
      <h2>3. Formato y requisitos técnicos</h2>
      <p>Los materiales se entregan en archivos PDF, en español. Para leerlos necesitas un lector de PDF (los navegadores actuales lo incluyen) en ordenador, tableta o móvil. La lectura en la web necesita un navegador actualizado y una cuenta gratuita de FintradeX. Los archivos no llevan protección anticopia (DRM).</p>
      <h2>4. Quién puede comprar y cómo se contrata</h2>
      <ul>
        <li>Para comprar tienes que ser mayor de edad o contar con el permiso de tus padres o tutores.</li>
        <li>Pasos: eliges el producto en la página del pack, pasas a la página de pago de Stripe, revisas el resumen del pedido (producto, precio con impuestos y correo de entrega), aceptas estas condiciones y la entrega inmediata, y pagas. Antes de pagar puedes corregir cualquier dato o volver atrás.</li>
        <li>El contrato se celebra en español. Tras el pago recibes en tu correo, enviado por Link (Stripe), el recibo y la factura en PDF, que te sirven de copia del contrato. Conservamos el registro de la compra para gestionar el acceso, las devoluciones y las obligaciones fiscales.</li>
      </ul>
      <h2>5. Precio y pago</h2>
      <p>El precio es el que aparece en la página de compra en el momento de pagar, con los impuestos incluidos. Es un pago único, sin suscripción ni renovaciones.</p>
      <h2>6. Entrega</h2>
      <p>Tras el pago se activa el acceso para la cuenta de FintradeX con el mismo correo que usaste al pagar: desde la web descargas los PDF y lees los materiales completos. Si aún no tienes cuenta, créala gratis con ese correo. Si pagaste con otro correo, escríbenos a {TITULAR.email}.</p>
      <h2>7. Derecho de desistimiento</h2>
      <p>Al tratarse de contenido digital sin soporte material, la entrega empieza de inmediato tras el pago. En la página de pago tienes que marcar la casilla de aceptación de estas condiciones: al hacerlo, aceptas expresamente que la entrega empiece de inmediato y reconoces que, por ello, pierdes el derecho de desistimiento de 14 días (art. 103.m del texto refundido de la Ley General para la Defensa de los Consumidores y Usuarios). Sin marcar la casilla no se puede completar la compra. Lo anterior no afecta a la garantía voluntaria del apartado 8.</p>
      <h2>8. Garantía voluntaria de devolución</h2>
      <p>Aun así, si lo que has comprado no te resulta útil, puedes pedir la devolución del importe en los 14 días naturales siguientes a la compra escribiendo a {TITULAR.email} con el correo usado en la compra. No hace falta que des un motivo. Devolveremos el importe por el mismo medio de pago y retiraremos el acceso a la lectura completa. Esta garantía es voluntaria y no limita tus derechos legales.</p>
      <h2>9. Garantía legal de conformidad</h2>
      <p>Respondemos de cualquier falta de conformidad de los materiales que se manifieste en los dos años siguientes a la entrega, conforme a la normativa de consumidores. Si algún archivo no se descarga, está dañado o no corresponde con la descripción, escríbenos: lo corregiremos y, si no es posible, te devolveremos el importe. Las correcciones de erratas de cada material se publican sin coste para quien lo compró.</p>
      <h2>10. Licencia de uso</h2>
      <p>Los materiales son obra protegida por derechos de autor. La compra te da una licencia personal e intransferible para leerlos e imprimirlos para tu uso. No está permitido revenderlos, compartir los archivos ni publicarlos, total o parcialmente, sin autorización por escrito.</p>
      <h2>11. Contenido educativo</h2>
      <p>Los materiales tienen fines formativos y no son asesoramiento financiero. Lee el <Link className="enlace" href="/legal/riesgos">aviso de riesgos</Link>.</p>
      <h2>12. Reclamaciones y ley aplicable</h2>
      <p>Puedes escribirnos a {TITULAR.email}; te responderemos en el plazo máximo de un mes. Estas condiciones se rigen por la ley española. Si eres consumidor, puedes acudir a los tribunales de tu domicilio y a los servicios de consumo de tu comunidad autónoma.</p>
    </PaginaLegal>
  );
}
