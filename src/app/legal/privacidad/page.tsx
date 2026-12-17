import { metaPagina } from '@/lib/seo';
import { PaginaLegal, Titular } from '@/components/Legal';
import { TITULAR } from '@/lib/legal';
export const metadata = metaPagina('/legal/privacidad', 'Política de privacidad', 'Política de privacidad de FintradeX: qué datos tratamos, para qué y cuáles son tus derechos.');
export default function Privacidad() {
  return (
    <PaginaLegal titulo="Política de privacidad">
      <h2>1. Responsable del tratamiento</h2>
      <p><Titular />.</p>
      <h2>2. Qué datos tratamos</h2>
      <ul>
        <li>Cuenta: correo electrónico, nombre de usuario, nombre (opcional), país y contraseña (la guarda cifrada nuestro proveedor de autenticación; nosotros no la vemos).</li>
        <li>Si entras con Google o Apple: recibimos de ese servicio tu correo electrónico, tu nombre (si lo comparte) y un identificador de cuenta, solo para crear tu cuenta y dejarte entrar. Con Apple puedes ocultar tu correo real. No les enviamos tu actividad en FintradeX.</li>
        <li>Actividad en el simulador: operaciones con dinero <strong>virtual</strong>, cartera, retos, contactos, listas de seguimiento, diario, mensajes en foros y notificaciones.</li>
        <li>Datos técnicos de seguridad: dirección IP, fecha y navegador de los accesos, que registran nuestros proveedores de alojamiento y autenticación.</li>
        <li><strong>No</strong> tratamos datos bancarios ni financieros reales ni pedimos credenciales de brokers.</li>
      </ul>
      <h2>3. Finalidades y base jurídica</h2>
      <ul>
        <li>Prestar el servicio (cuenta, simulador, retos, rankings, perfil, foros y avisos): ejecución de las condiciones de uso (art. 6.1.b RGPD).</li>
        <li>Seguridad, prevención de abusos y moderación: interés legítimo (art. 6.1.f).</li>
        <li>Novedades por correo: solo con tu consentimiento, que puedes retirar en Mi cuenta (art. 6.1.a).</li>
        <li>Lista de espera del pack de materiales (si te apuntas): avisarte por correo de la apertura de la venta. Base: tu consentimiento (art. 6.1.a), que puedes retirar en cualquier momento en la página del pack. Si te das de baja, borramos tu inscripción y guardamos solo el registro de que diste y retiraste el consentimiento.</li>
        <li>Modo avanzado de FindiX AI (si se activa): consentimiento; se envía un resumen de la cuenta virtual sin tu correo ni tu diario.</li>
        <li>Compras del pack de materiales (cuando se abra la venta): darte acceso a los materiales, atender devoluciones y reclamaciones y cumplir las obligaciones fiscales. Guardamos de cada compra el correo, el producto, el importe, la moneda, la fecha y si se ha reembolsado, que nos envía Stripe; nunca los datos de tu tarjeta. Base: ejecución del contrato (art. 6.1.b) y obligación legal (art. 6.1.c).</li>
        <li>Formulario de contacto: responder a tu mensaje con el nombre y el correo que indiques. Base: tu consentimiento (art. 6.1.a). Guardamos además un código cifrado e irreversible derivado de tu dirección IP para limitar el envío masivo de mensajes (interés legítimo, art. 6.1.f).</li>
        <li>Cumplir obligaciones legales (art. 6.1.c).</li>
      </ul>
      <h2>4. Qué ven otras personas</h2>
      <p>Tu nombre de usuario, país, presentación, rentabilidad y posición en rankings y retos son públicos. Tus operaciones se muestran según la privacidad que elijas en Mi cuenta (todos, solo contactos o nadie) y con el retraso que fijes. Tu correo nunca se publica.</p>
      <h2>5. Conservación</h2>
      <p>Mientras mantengas la cuenta. Si la eliminas, se borran tu perfil y tu actividad de inmediato, salvo las copias de seguridad, que se sobrescriben en un plazo máximo de 30 días, y lo que la ley obligue a conservar, bloqueado y solo para ese fin. Los registros técnicos de acceso se conservan como máximo 12 meses. La inscripción en la lista de espera se conserva hasta que te des de baja o, como máximo, hasta 12 meses después de abrirse la venta. Los datos de las compras se conservan durante los plazos que exige la normativa fiscal y mercantil, aunque elimines la cuenta, bloqueados y solo para ese fin. Los mensajes del formulario de contacto se conservan hasta 12 meses después de responderlos. Los mensajes publicados en foros se borran junto con la cuenta.</p>
      <h2>6. Destinatarios</h2>
      <p>No vendemos datos. Usamos encargados del tratamiento con contrato (art. 28): Supabase Inc. (base de datos y autenticación, con los datos alojados en la UE), Vercel Inc. (alojamiento de la web), el servicio de envío de correos que usemos, Stripe, que gestiona la venta con Stripe Managed Payments: a través de su servicio Link actúa como vendedor registrado de la transacción y trata tus datos de pago como responsable independiente, con su propia política de privacidad, y nunca nos da los datos de tu tarjeta, y, solo si activas el modo avanzado de FindiX AI, Anthropic PBC (IA). Los proveedores de cotizaciones no reciben datos personales: los tipos de cambio del Banco Central Europeo se consultan desde nuestro servidor, sin datos tuyos. El Radar de noticias consulta las fuentes oficiales desde nuestro servidor, sin enviarles datos tuyos; solo si pulsas un enlace, tu navegador abre la web de esa fuente, con su propia política de privacidad. El Radar no carga imágenes ni otros contenidos de servidores externos. Los paneles de cotizaciones de TradingView (Mercado real) solo se cargan si los activas: entonces tu navegador se conecta directamente con TradingView, que actúa como responsable independiente y recibe tu dirección IP y datos técnicos del navegador; nosotros no le enviamos ningún dato de tu cuenta. Las páginas cargan el código de publicidad de Google AdSense: tu navegador se conecta con Google Ireland Ltd., que actúa como responsable independiente y recibe tu dirección IP y datos técnicos del navegador; solo usa cookies o identificadores para anuncios personalizados o medición si das tu consentimiento en su mensaje (art. 6.1.a RGPD y art. 22.2 LSSI). No le enviamos ningún dato de tu cuenta ni de tu actividad.</p>
      <h2>7. Transferencias internacionales</h2>
      <p>Si algún proveedor trata datos fuera del Espacio Económico Europeo, se hará con una decisión de adecuación (como el Marco de Privacidad de Datos UE-EE. UU.) o con cláusulas contractuales tipo.</p>
      <h2>8. Tus derechos</h2>
      <p>Puedes ejercer los derechos de acceso, rectificación, supresión, oposición, limitación y portabilidad, y retirar tu consentimiento. En <strong>Mi cuenta → Mis datos (RGPD)</strong> puedes descargar todos tus datos y eliminar tu cuenta. También puedes escribir a {TITULAR.email} indicando tu nombre de usuario; te responderemos en el plazo máximo de un mes. Si no estás conforme, puedes reclamar ante la Agencia Española de Protección de Datos (www.aepd.es).</p>
      <h2>9. Menores</h2>
      <p>FintradeX solo puede usarse a partir de los <strong>14 años</strong> (art. 7 LOPDGDD). Si detectamos una cuenta de un menor de 14 años, la eliminaremos.</p>
      <h2>10. Decisiones automatizadas</h2>
      <p>No tomamos decisiones automatizadas que te produzcan efectos jurídicos. FindiX AI solo genera textos educativos sobre tus operaciones virtuales. El cierre automático de posiciones (stop loss o cierre forzoso) es una regla del juego que afecta solo a dinero virtual.</p>
      <h2>11. Seguridad</h2>
      <p>Conexión cifrada (HTTPS), contraseñas con hash, base de datos inaccesible desde el navegador (todas las operaciones pasan por nuestro servidor), copias de seguridad y registro de accesos.</p>
      <h2>12. Cookies y almacenamiento local</h2>
      <p>Usamos almacenamiento técnico imprescindible para mantener tu sesión y, solo con tu consentimiento, las cookies publicitarias de Google AdSense. Más información en <a className="enlace" href="/legal/cookies">Cookies y almacenamiento</a>.</p>
      <h2>13. Cambios</h2>
      <p>Si cambiamos esta política de forma relevante, te avisaremos en la app antes de que el cambio se aplique.</p>
    </PaginaLegal>
  );
}
