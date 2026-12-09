import type { MetadataRoute } from 'next';
const BASE = process.env.NEXT_PUBLIC_URL_WEB || 'https://fintradex-web.vercel.app';
const RUTAS = ['', '/empieza', '/sobre-fintradex', '/contacto', '/pack', '/simulador', '/mercados', '/retos', '/ranking', '/radar', '/aprende', '/aprende/ebook', '/aprende/curso-claude', '/aprende/casos', '/aprende/prompts',
  '/legal/aviso-legal', '/legal/privacidad', '/legal/condiciones', '/legal/cookies', '/legal/venta', '/legal/riesgos'];
export default function sitemap(): MetadataRoute.Sitemap {
  return RUTAS.map((r) => ({ url: `${BASE}${r}`, changeFrequency: 'weekly', priority: r === '' || r === '/empieza' ? 1 : 0.6 }));
}
