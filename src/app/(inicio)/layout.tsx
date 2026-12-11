import { metaPagina } from '@/lib/seo';

export const metadata = metaPagina('/', 'Simulador de bolsa gratuito', 'Simulador de bolsa educativo y gratuito: aprende a invertir con el capital virtual que elijas (de 500 a 100.000 € o $), retos con amigos y formación. Precios simulados salvo los marcados como reales; sin dinero real.', { title: { absolute: 'FintradeX · Simulador de bolsa gratuito' } });

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
