import { metaPagina } from '@/lib/seo';
import { PaginaLegal } from '@/components/Legal';
import { TITULAR } from '@/lib/legal';
export const metadata = metaPagina('/legal/condiciones', 'Condiciones de uso', 'Condiciones de uso de FintradeX, el simulador de bolsa educativo con dinero virtual.');
export default function Condiciones() {
  return (
    <PaginaLegal titulo="Condiciones de uso">
      <h2>1. Servicio</h2>
      <p>FintradeX ofrece gratuitamente un simulador de bolsa con dinero virtual, retos entre usuarios, rankings, foros y contenidos educativos gratuitos. Los materiales de formación completos son de pago y su compra se rige además por las <a className="enlace" href="/legal/venta">condiciones de venta</a>. El dinero virtual no tiene valor, no se puede canjear y no puede transferirse.</p>
      <h2>2. Requisitos</h2>
      <ul><li>Tener al menos 14 años. Si tienes entre 14 y 17 años, te recomendamos usar FintradeX con conocimiento de tus padres o tutores.</li><li>Facilitar un correo válido y mantener la contraseña en secreto.</li><li>Una cuenta por persona.</li></ul>
      <h2>3. Normas de la comunidad</h2>
      <ul><li>Prohibido publicar spam, insultos, datos personales de terceros, información falsa sobre personas o empresas, o contenido ilegal.</li><li>Puedes denunciar cualquier mensaje con el botón «Denunciar». Los que reciben tres denuncias se ocultan automáticamente. Si crees que un mensaje se ha ocultado por error o quieres avisarnos de un contenido ilegal, escribe a {TITULAR.email}. Podemos retirar contenidos y suspender las cuentas que incumplan estas normas.</li></ul>
      <h2>4. Reglas del simulador</h2>
      <ul>
        <li>Capital virtual inicial: el que elijas, de 500 a 100.000, en euros o dólares. Puedes añadir capital virtual y reiniciar la cuenta (con un capital y una moneda nuevos); al reiniciar sales de los retos ya empezados que usan la cuenta principal.</li>
        <li>Comisión: 0,10 % del importe de cada operación. Las órdenes a mercado se ejecutan al precio de compra (ask) o de venta (bid) del momento; con el mercado cerrado quedan en cola hasta la apertura.</li>
        <li>CFD: garantía según el tipo de activo (acciones 20 %, índices y materias primas 5–10 %, divisas 3,33–20 %, criptomonedas 50 %). Si el patrimonio cae por debajo del 50 % de la garantía usada, se cierran posiciones automáticamente.</li>
        <li>Retos: gana quien más aumenta el porcentaje de su balance entre el inicio y el final; las comisiones y el capital añadido no cuentan.</li>
      </ul>
      <h2>5. Responsabilidad</h2>
      <p>El servicio se ofrece «tal cual», con fines educativos. No garantizamos su disponibilidad continua ni que los precios simulados reflejen el mercado real.</p>
      <h2>6. Baja</h2>
      <p>Puedes eliminar tu cuenta en cualquier momento desde Mi cuenta → Mis datos (RGPD).</p>
      <h2>7. Cambios</h2>
      <p>Si cambiamos estas condiciones de forma relevante, te avisaremos en la app. Si no estás de acuerdo, puedes darte de baja.</p>
      <h2>8. Ley aplicable</h2>
      <p>Estas condiciones se rigen por la ley española. Si eres consumidor, puedes acudir a los tribunales de tu domicilio.</p>
    </PaginaLegal>
  );
}
