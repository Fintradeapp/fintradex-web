import CineSeccion from '@/components/CineSeccion';
import { metaPagina } from '@/lib/seo';

export const metadata = metaPagina('/ranking', 'Ranking de inversores', 'Clasificación de las carteras virtuales de los inversores de FintradeX. Se actualiza cada hora. Dinero virtual, sin dinero real.');

export default function Layout({ children }: { children: React.ReactNode }) {
  return <><CineSeccion ruta="/ranking" />{children}</>;
}
