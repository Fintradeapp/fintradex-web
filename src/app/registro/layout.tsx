import { metaPagina } from '@/lib/seo';

export const metadata = metaPagina('/registro', 'Crea tu cuenta gratis', 'Regístrate gratis en FintradeX y aprende a invertir en bolsa con dinero virtual: simulador, retos con amigos y formación. Sin tarjeta ni datos bancarios.');

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
