import CineSeccion from '@/components/CineSeccion';
import { metaPagina } from '@/lib/seo';

export const metadata = metaPagina('/radar', 'Radar: noticias y calendario económico', 'Noticias de mercado y calendario económico con fuentes oficiales para seguir lo que mueve la bolsa, con filtros y alertas mientras tienes FintradeX abierto.');

export default function Layout({ children }: { children: React.ReactNode }) {
  return <><CineSeccion ruta="/radar" />{children}</>;
}
