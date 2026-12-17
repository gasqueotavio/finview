// Content-Security-Policy: de onde a página pode carregar scripts, imagens etc. e para onde pode
// mandar dados. Usada em next.config.ts.
//
// Scripts inline ficam liberados ('unsafe-inline'): o Next manda os dados da página em scripts
// inline, e o nonce que permitiria barrar os outros não funciona com páginas pré-renderizadas
// (cacheComponents). O que ela barra: script de outro site, envio de dados para fora
// (connect-src, img-src, form-action), <base> e plugins. Quem protege a sessão de um script
// inline é o httpOnly (src/shared/db/cookies.ts).

/**
 * true = só observa: o navegador avisa no console o que bloquearia, sem bloquear nada.
 * Depois de conferir em produção (login com captcha, Google, boleto, notificações), mude para false.
 */
export const CSP_SO_OBSERVA = true;

// Captcha (Cloudflare Turnstile): o script e o quadro do desafio.
const TURNSTILE = "https://challenges.cloudflare.com";

export function montarCsp({ desenvolvimento }: { desenvolvimento: boolean }) {
  return [
    "default-src 'self'",
    // O React usa eval só em desenvolvimento, para mostrar os erros.
    `script-src 'self' 'unsafe-inline' ${TURNSTILE}${desenvolvimento ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    `frame-src ${TURNSTILE}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export const cabecalhoCsp = {
  key: CSP_SO_OBSERVA ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy",
  value: montarCsp({ desenvolvimento: process.env.NODE_ENV === "development" }),
};
