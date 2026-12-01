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

/**
 * Coloque dentro do <form>: envia o token no campo "captchaToken".
 * `reiniciar`: mude a cada resposta do servidor (ex.: o estado do useActionState). O token só
 * vale uma vez, então depois de cada tentativa o widget gera outro.
 */
export function CampoCaptcha({ reiniciar }: { reiniciar?: unknown }) {
  const caixa = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const [token, setToken] = useState("");
  const [erro, setErro] = useState(false);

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
          callback: (novo: string) => setToken(novo),
          "expired-callback": () => setToken(""),
          "error-callback": () => setToken(""),
        });
      })
      .catch(() => !cancelado && setErro(true));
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

  if (!CHAVE) return null;
  return (
    <div>
      <input type="hidden" name="captchaToken" value={token} />
      <div ref={caixa} />
      {erro && (
        <p className="text-xs text-critico">
          Não foi possível carregar a verificação anti-robô. Desative bloqueadores para este site e recarregue a página.
        </p>
      )}
    </div>
  );
}
