import { metaPagina } from '@/lib/seo';
import Link from 'next/link';
import { PaginaLegal } from '@/components/Legal';
export const metadata = metaPagina('/legal/riesgos', 'Aviso de riesgos', 'Aviso de riesgos: FintradeX es contenido educativo con dinero virtual y no es asesoramiento financiero.');
export default function Riesgos() {
  return (
    <PaginaLegal titulo="Aviso de riesgos">
      <h2>1. Contenido educativo, no asesoramiento</h2>
      <p>FintradeX, su simulador y sus materiales tienen fines formativos. No son asesoramiento financiero ni recomendaciones personalizadas de compra o venta, y FintradeX no es una empresa de servicios de inversión. Antes de invertir dinero real, valora tu situación y, si lo necesitas, consulta a un profesional autorizado. Puedes comprobar si una entidad está autorizada en la web de la CNMV (www.cnmv.es).</p>
      <h2>2. Riesgo de perder dinero</h2>
      <p>Invertir en los mercados financieros implica el riesgo de perder parte o todo el capital. Los productos apalancados, como los CFD, son complejos y amplifican tanto las ganancias como las pérdidas: la mayoría de los inversores minoristas que operan con CFD pierden dinero. Las criptomonedas son muy volátiles y en muchos casos no están reguladas.</p>
      <h2>3. Sin promesas de resultados</h2>
      <p>Ni los materiales ni el simulador garantizan ganancias. Los resultados pasados, los de un backtest y los obtenidos en el simulador no indican resultados futuros. Los ejemplos y casos prácticos usan datos ficticios o simulados.</p>
      <h2>4. Simulador</h2>
      <p>El simulador opera con dinero virtual y no envía órdenes a ningún mercado ni bróker. Salvo que se indique lo contrario, los precios son simulados y las empresas e índices, ficticios. Operar con dinero real tiene costes, ejecuciones y emociones distintos.</p>
      <h2>5. Inteligencia artificial</h2>
      <p>Las herramientas de IA, como Claude o FindiX AI, pueden equivocarse, inventar datos o generar código con errores. Comprueba siempre los datos en su fuente y no tomes decisiones de inversión basadas solo en lo que diga una IA. Nunca compartas con una IA contraseñas, claves de API ni datos de tus cuentas reales.</p>
      <p>Más información en las <Link className="enlace" href="/legal/condiciones">condiciones de uso</Link>.</p>
    </PaginaLegal>
  );
}
