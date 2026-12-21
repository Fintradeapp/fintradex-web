import CineSeccion from '@/components/CineSeccion';
import { metaPagina } from '@/lib/seo';

export const metadata = metaPagina('/foros', 'Opiniones de inversores sobre los valores', 'Comentarios recientes de la comunidad de FintradeX sobre acciones, ETF y criptomonedas. Opiniones de usuarios, no asesoramiento financiero.');

export default function Layout({ children }: { children: React.ReactNode }) {
  return <><CineSeccion ruta="/foros" />{children}</>;
}
