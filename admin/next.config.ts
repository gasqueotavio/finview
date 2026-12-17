import type { NextConfig } from "next";
import path from "node:path";

// O painel só abre para quem sabe o endereço e tem conta de administrador; mesmo assim, nada
// de indexar, de abrir dentro de outro site ou de mandar o endereço para outros sites.
const desenvolvimento = process.env.NODE_ENV !== "production";
const csp = [
  "default-src 'self'",
  // O Next põe scripts inline na página; o Turnstile vem da Cloudflare.
  `script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com${desenvolvimento ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "frame-src https://challenges.cloudflare.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // O repositório do FinView fica na pasta de cima, com outro package-lock: o painel é só esta pasta.
  turbopack: { root: path.join(__dirname) },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
    ];
  },
};

export default nextConfig;
