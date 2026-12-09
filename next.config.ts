import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // El PDF del recurso gratuito se lee del disco en la ruta de descargas.
  outputFileTracingIncludes: { '/api/descargas/[id]': ['./recursos/**'] },
  partialPrefetching: true,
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
