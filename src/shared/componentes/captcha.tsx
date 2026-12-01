"use client";

import { useEffect, useRef, useState } from "react";

// Cloudflare Turnstile: verificação anti-robô no cadastro, no login com senha e na recuperação
// de senha. O Supabase confere o token (a chave secreta fica no painel do Supabase, não aqui).
// Sem NEXT_PUBLIC_TURNSTILE_SITE_KEY, não aparece nada e os formulários funcionam como antes.
// Na maioria das vezes não pede nada: só mostra um desafio se desconfiar do acesso.

const CHAVE = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

type Turnstile = {
  render: (el: HTMLElement, opcoes: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let carregando: Promise<Turnstile> | null = null;
function carregarTurnstile(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  carregando ??= new Promise((ok, falha) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => (window.turnstile ? ok(window.turnstile) : falha(new Error("Turnstile não carregou")));
    script.onerror = () => {
      carregando = null;
      falha(new Error("Turnstile não carregou"));
    };
    document.head.appendChild(script);
  });
  return carregando;
}

/** Códigos comuns do Turnstile, em português (o resto aparece só com o número). */
function explicarErro(codigo: string) {
  if (codigo.startsWith("110200")) return "este endereço do site não está liberado no widget da Cloudflare";
  if (codigo.startsWith("1101") || codigo.startsWith("1102")) return "a chave do site do captcha está errada";
  if (codigo.startsWith("300") || codigo.startsWith("600")) return "a verificação desconfiou do acesso; recarregue a página";
  return "a verificação falhou";
}

/**
 * Captcha para formulários. Devolve o campo (ponha dentro do <form>) e se o token já está
 * pronto: desabilite o envio enquanto `pronto` for false, senão o pedido vai sem token e o
 * Supabase recusa. Sem captcha configurado, `pronto` é sempre true e o campo é vazio.
 * `reiniciar`: mude a cada resposta do servidor (o token só vale uma vez).
 */
export function useCaptcha(reiniciar?: unknown) {
  const caixa = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const [token, setToken] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!CHAVE || !caixa.current) return;
    let cancelado = false;
    carregarTurnstile()
      .then((t) => {
        if (cancelado || !caixa.current) return;
        widget.current = t.render(caixa.current, {
          sitekey: CHAVE,
          language: "pt-br",
          appearance: "interaction-only",
          callback: (novo: string) => {
            setErro(null);
            setToken(novo);
          },
          "expired-callback": () => setToken(""),
          "error-callback": (codigo: string) => {
            setToken("");
            setErro(`${explicarErro(String(codigo))} (código ${codigo})`);
            // Deixa o Turnstile tentar de novo sozinho quando o erro é passageiro.
            return false;
          },
        });
      })
      .catch(() => !cancelado && setErro("não foi possível carregar a verificação; desative bloqueadores para este site e recarregue"));
    return () => {
      cancelado = true;
      if (widget.current) window.turnstile?.remove(widget.current);
      widget.current = null;
    };
  }, []);

  // Token usado: pede outro.
  useEffect(() => {
    if (widget.current && window.turnstile) {
      setToken("");
      window.turnstile.reset(widget.current);
    }
  }, [reiniciar]);

  const campo = CHAVE ? (
    <div className="flex flex-col gap-1">
      <input type="hidden" name="captchaToken" value={token} />
      <div ref={caixa} />
      {erro && <p className="text-xs text-critico">Verificação anti-robô: {erro}.</p>}
    </div>
  ) : null;

  return { campo, pronto: !CHAVE || Boolean(token) };
}
