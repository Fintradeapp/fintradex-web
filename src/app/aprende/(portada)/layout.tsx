import CineSeccion from '@/components/CineSeccion';
import { metaPagina } from '@/lib/seo';

export const metadata = metaPagina('/aprende', 'Aprende a invertir desde cero', 'Formación de bolsa para principiantes: materiales, casos prácticos y una guía rápida del simulador para aprender a invertir con método y sin dinero real.');

export default function Layout({ children }: { children: React.ReactNode }) {
  return <><CineSeccion ruta="/aprende" />{children}</>;
}
