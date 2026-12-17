import type { NextConfig } from "next";
import { cabecalhoCsp } from "./src/shared/csp";

const headersDeSeguranca = [
  // Força HTTPS por 2 anos, inclusive subdomínios.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  experimental: {
    serverActions: {
      // Leitura de boleto com IA: arquivo de até 5 MB + a folga do multipart.
      // (Na Vercel, o limite por requisição é 4,5 MB; fotos grandes são reduzidas no navegador.)
      bodySizeLimit: "6mb",
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: headersDeSeguranca },
      // CSP nas páginas. Ficam de fora o service worker e os comprovantes: têm a própria (o PDF
      // não abriria no Chrome com object-src 'none').
      { source: "/((?!sw\\.js$|comprovantes/).*)", headers: [cabecalhoCsp] },
      // Service worker: sempre a versão mais nova e só scripts do próprio site.
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
