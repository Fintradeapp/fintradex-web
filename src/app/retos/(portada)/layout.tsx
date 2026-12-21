import CineSeccion from '@/components/CineSeccion';
import { metaPagina } from '@/lib/seo';

export const metadata = metaPagina('/retos', 'Retos de inversión con amigos', 'Crea un reto de bolsa con dinero virtual e invita a tus amigos con un enlace o código. Cada participante recibe una cartera nueva con el mismo capital.');

export default function Layout({ children }: { children: React.ReactNode }) {
  return <><CineSeccion ruta="/retos" />{children}</>;
}
