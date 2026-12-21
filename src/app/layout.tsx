import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import '@fontsource-variable/montserrat';
import '@fontsource/great-vibes/latin-400.css';
import '@fontsource/great-vibes/latin-ext-400.css';
import './globals.css';
import ProveedorSesion from '@/components/Sesion';
import Cabecera from '@/components/Cabecera';
import Pie from '@/components/Pie';
import Intro from '@/components/Intro';
import { CLAVE_INTRO } from '@/lib/intro';
import { URL_WEB, NOMBRE, IMAGEN_SOCIAL } from '@/lib/seo';

// Identificador público de editor de Google AdSense (no es un secreto: aparece en el código de cualquier web con anuncios).
const ADSENSE_CLIENTE = 'ca-pub-7085905182923301';

const DESCRIPCION = 'Simulador de bolsa educativo y gratuito: aprende a invertir con el capital virtual que elijas (de 500 a 100.000 € o $), retos contra tus amigos y FindiX AI. Precios simulados, sin dinero real.';

export const metadata: Metadata = {
  metadataBase: new URL(URL_WEB),
  applicationName: NOMBRE,
  title: { default: 'FintradeX · Simulador de bolsa gratuito', template: '%s · FintradeX' },
  description: DESCRIPCION,
  openGraph: { type: 'website', siteName: NOMBRE, locale: 'es_ES', title: 'FintradeX · Simulador de bolsa gratuito', description: DESCRIPCION, images: [IMAGEN_SOCIAL] },
  twitter: { card: 'summary_large_image', title: 'FintradeX · Simulador de bolsa gratuito', description: DESCRIPCION, images: [IMAGEN_SOCIAL.url] },
  // Código de verificación de Google Search Console (metaetiqueta). No es secreto; se configura en Vercel si se elige este método.
  ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ? { verification: { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } } : {}),
  other: { 'google-adsense-account': ADSENSE_CLIENTE },
};

// Datos estructurados (schema.org) para que los buscadores entiendan qué es FintradeX. Solo hechos comprobables: sin valoraciones ni cifras inventadas.
const DATOS_ESTRUCTURADOS = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Organization', '@id': `${URL_WEB}/#organizacion`, name: NOMBRE, url: URL_WEB, logo: `${URL_WEB}/logo-fintradex.png` },
    { '@type': 'WebSite', '@id': `${URL_WEB}/#web`, name: NOMBRE, url: URL_WEB, inLanguage: 'es-ES', publisher: { '@id': `${URL_WEB}/#organizacion` } },
    { '@type': 'WebApplication', name: 'FintradeX · Simulador de bolsa', url: URL_WEB, applicationCategory: 'EducationalApplication', operatingSystem: 'Web', inLanguage: 'es-ES', description: DESCRIPCION,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' }, publisher: { '@id': `${URL_WEB}/#organizacion` } },
  ],
};
export const viewport: Viewport = { themeColor: '#0B1F3A', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        {/* La intro no se muestra si ya se vio en esta sesión, si se llega desde un anuncio o una campaña (gclid, utm_…), en las páginas de aterrizaje y legales, ni a los robots. Se decide antes de pintar nada (sin parpadeo). */}
        <script dangerouslySetInnerHTML={{ __html: `try{if(sessionStorage.getItem('${CLAVE_INTRO}')||/[?&](gclid|gbraid|wbraid|utm_[a-z]+)=/.test(location.search)||/^\\/(empieza|pack|sobre-fintradex|contacto|legal)(\\/|$)/.test(location.pathname)||/bot|crawl|spider|Google-|AdsBot|Lighthouse/i.test(navigator.userAgent))document.documentElement.classList.add('sin-intro')}catch(e){}` }} />
        {/* Código de Google AdSense. El mensaje de consentimiento (RGPD) lo muestra la propia etiqueta cuando se configura en AdSense → Privacidad y mensajes. */}
        <script async src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENTE}`} crossOrigin="anonymous" />
        <link rel="preload" href="/intro-logo.webp" as="image" type="image/webp" fetchPriority="high" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(DATOS_ESTRUCTURADOS).replace(/</g, '\\u003c') }} />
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
