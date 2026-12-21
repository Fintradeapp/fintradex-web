import CineSeccion from '@/components/CineSeccion';
import { metaPagina } from '@/lib/seo';

export const metadata = metaPagina('/mercado-real', 'Mercado real: gráficos e índices en directo', 'Gráficos e índices de mercado reales para seguir la bolsa, con aviso de la fuente y del posible retraso. Para practicar sin riesgo, usa el simulador con dinero virtual.');

export default function Layout({ children }: { children: React.ReactNode }) {
  return <><CineSeccion ruta="/mercado-real" />{children}</>;
}
