import { metaPagina } from '@/lib/seo';
import { PaginaLegal, Titular } from '@/components/Legal';
export const metadata = metaPagina('/legal/aviso-legal', 'Aviso legal', 'Aviso legal de FintradeX: titular del sitio, objeto de la web, cotizaciones, propiedad intelectual y ley aplicable.');
export default function AvisoLegal() {
  return (
    <PaginaLegal titulo="Aviso legal">
      <h2>Titular del sitio (art. 10 LSSI)</h2>
      <p><Titular />.</p>
      <h2>Objeto</h2>
      <p>FintradeX es un simulador de bolsa con fines exclusivamente educativos y de entretenimiento. Todas las operaciones se hacen con <strong>dinero virtual</strong>; no se ejecutan órdenes reales ni se presta ningún servicio de inversión.</p>
      <h2>No es asesoramiento financiero</h2>
      <p>Ningún contenido de FintradeX, incluidos los análisis de FindiX AI, los rankings o las opiniones de otros usuarios, constituye una recomendación de inversión. Los resultados en el simulador no garantizan resultados reales. Invertir con dinero real conlleva riesgo de pérdida.</p>
      <h2>Cotizaciones</h2>
      <p>Mientras no se indique otra fuente, los precios son <strong>simulados</strong> por FintradeX y las empresas e índices son ficticios. Las divisas, materias primas y criptomonedas usan nombres reales, pero sus precios en el simulador no son cotizaciones reales.</p>
      <h2>Propiedad intelectual</h2>
      <p>La marca FintradeX, su logotipo, su mascota FindiX AI, el diseño y el código son de su titular. Los materiales de formación (ebook, curso, biblioteca de prompts, casos prácticos y recursos gratuitos) son obra protegida por derechos de autor: no se pueden copiar, distribuir ni publicar, total o parcialmente, sin autorización por escrito, salvo el uso personal que permitan las <a className="enlace" href="/legal/venta">condiciones de venta</a>. Los mensajes publicados por los usuarios son responsabilidad de sus autores.</p>
      <h2>Ley aplicable</h2>
      <p>Este sitio se rige por la ley española. Si eres consumidor, puedes acudir a los tribunales de tu domicilio.</p>
    </PaginaLegal>
  );
}
