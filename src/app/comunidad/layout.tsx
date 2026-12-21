import CineSeccion from '@/components/CineSeccion';
import { metaPagina } from '@/lib/seo';

export const metadata = metaPagina('/comunidad', 'Comunidad', 'Sigue las operaciones de tus contactos y de los participantes de tus retos en el simulador de bolsa de FintradeX.');

export default function Layout({ children }: { children: React.ReactNode }) {
  return <><CineSeccion ruta="/comunidad" />{children}</>;
}
