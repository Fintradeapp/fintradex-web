import type { MetadataRoute } from 'next';
const BASE = process.env.NEXT_PUBLIC_URL_WEB || 'https://www.fintradexapp.com';
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: '*', allow: '/', disallow: ['/api/', '/cuenta', '/notificaciones', '/nueva-contrasena', '/auth/'] }], sitemap: `${BASE}/sitemap.xml` };
}
