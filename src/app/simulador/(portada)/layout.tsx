import CineSeccion from '@/components/CineSeccion';
import { metaPagina } from '@/lib/seo';

export const metadata = metaPagina('/simulador', 'Simulador de bolsa gratis con dinero virtual', 'Practica en bolsa sin arriesgar tu dinero: compra y vende acciones, ETF, divisas y cripto con el capital virtual que elijas, usa stop loss y revisa tus estadísticas.');

export default function Layout({ children }: { children: React.ReactNode }) {
  return <><CineSeccion ruta="/simulador" />{children}</>;
}
