import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // El PDF del recurso gratuito se lee del disco en la ruta de descargas.
  outputFileTracingIncludes: { '/api/descargas/[id]': ['./recursos/**'] },
  partialPrefetching: true,
  // La dirección antigua de Vercel redirige al dominio propio para que Google no vea dos webs iguales.
  // Las rutas /api/ se dejan como están para no romper integraciones que aún usen la dirección antigua.
  // REDIRIGIR_A_DOMINIO=0 en Vercel la desactiva (p. ej. si el dominio propio deja de funcionar). Es temporal (307)
  // para que los navegadores no la guarden para siempre.
  async redirects() {
    if (process.env.REDIRIGIR_A_DOMINIO === '0') return [];
    return ['fintradex-web.vercel.app', 'fintradexapp.vercel.app'].map((host) => (
      { source: '/:ruta((?!api/).*)', has: [{ type: 'host', value: host }], destination: 'https://www.fintradexapp.com/:ruta', permanent: false }));
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
