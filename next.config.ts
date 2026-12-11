import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // El PDF del recurso gratuito se lee del disco en la ruta de descargas.
  outputFileTracingIncludes: { '/api/descargas/[id]': ['./recursos/**'] },
  partialPrefetching: true,
  // La dirección antigua de Vercel redirige al dominio propio para que Google no vea dos webs iguales.
  // Las rutas /api/ se dejan como están para no romper integraciones que aún usen la dirección antigua.
  async redirects() {
    return [{ source: '/:ruta((?!api/).*)', has: [{ type: 'host', value: 'fintradex-web.vercel.app' }], destination: 'https://www.fintradexapp.com/:ruta', permanent: true }];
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
