import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import './globals.css';
import ProveedorSesion from '@/components/Sesion';
import Cabecera from '@/components/Cabecera';
import Pie from '@/components/Pie';
import Intro from '@/components/Intro';
import { CLAVE_INTRO } from '@/lib/intro';

export const metadata: Metadata = {
  title: { default: 'FintradeX · Simulador de bolsa gratuito', template: '%s · FintradeX' },
  description: 'Simulador de bolsa educativo y gratuito: aprende a invertir con el capital virtual que elijas (de 500 a 100.000 € o $), retos contra tus amigos y FindiX AI. Precios simulados, sin dinero real.',
};
export const viewport: Viewport = { themeColor: '#0B1F3A', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        {/* Si la intro ya se vio en esta sesión, se oculta antes de pintar nada (sin parpadeo). */}
        <script dangerouslySetInnerHTML={{ __html: `try{if(sessionStorage.getItem('${CLAVE_INTRO}'))document.documentElement.classList.add('sin-intro')}catch(e){}` }} />
        <link rel="preload" href="/intro-logo.webp" as="image" type="image/webp" fetchPriority="high" />
      </head>
      <body className="flex min-h-screen flex-col">
        <Intro />
        <ProveedorSesion>
          <a href="#contenido" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-oro focus:px-3 focus:py-2 focus:text-marino">Saltar al contenido</a>
          <Suspense fallback={<div className="h-16 bg-marino" />}><Cabecera /></Suspense>
          <main id="contenido" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6"><Suspense fallback={<p className="py-8 text-sm text-texto-2">Cargando…</p>}>{children}</Suspense></main>
          <Pie />
        </ProveedorSesion>
      </body>
    </html>
  );
}
