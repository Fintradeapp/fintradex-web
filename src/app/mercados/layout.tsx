import CineSeccion from '@/components/CineSeccion';
import { metaPagina } from '@/lib/seo';

export const metadata = metaPagina('/mercados', 'Mercados: acciones, ETF, divisas y cripto', 'Consulta los valores disponibles en el simulador de FintradeX: acciones, ETF, divisas y criptomonedas. Cada precio indica si es real, con retraso o simulado.');

export default function Layout({ children }: { children: React.ReactNode }) {
  return <><CineSeccion ruta="/mercados" />{children}</>;
}
