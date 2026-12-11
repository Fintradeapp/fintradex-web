import { metaPagina } from '@/lib/seo';

export const metadata = metaPagina('/entrar', 'Entrar', 'Entra en tu cuenta de FintradeX para seguir practicando en el simulador de bolsa con dinero virtual.');

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
