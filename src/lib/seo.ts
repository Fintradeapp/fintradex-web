// Metadatos para buscadores y redes sociales (título, descripción, dirección canónica y vista previa).
import type { Metadata } from 'next';

export const URL_WEB = (process.env.NEXT_PUBLIC_URL_WEB || 'https://www.fintradexapp.com').replace(/\/+$/, '');
export const NOMBRE = 'FintradeX';
export const IMAGEN_SOCIAL = { url: '/og-fintradex.png', width: 1200, height: 630, alt: 'FintradeX · Simulador de bolsa gratuito con dinero virtual' };

/** Metadatos de una página pública. `ruta` es la dirección canónica relativa (p. ej. '/simulador'). */
export function metaPagina(ruta: string, titulo: string, descripcion: string, extra: Metadata = {}): Metadata {
  return {
    title: titulo,
    description: descripcion,
    alternates: { canonical: ruta },
    // Al definir openGraph en una página se sustituye el de la raíz entero, así que se repiten aquí los campos comunes.
    openGraph: { type: 'website', siteName: NOMBRE, locale: 'es_ES', url: ruta, title: `${titulo} · ${NOMBRE}`, description: descripcion, images: [IMAGEN_SOCIAL] },
    twitter: { card: 'summary_large_image', title: `${titulo} · ${NOMBRE}`, description: descripcion, images: [IMAGEN_SOCIAL.url] },
    ...extra,
  };
}
