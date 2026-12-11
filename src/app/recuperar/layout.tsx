import { metaPagina } from '@/lib/seo';

export const metadata = metaPagina('/recuperar', 'Recuperar contraseña', 'Recupera el acceso a tu cuenta de FintradeX.', { robots: { index: false, follow: true } });

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
