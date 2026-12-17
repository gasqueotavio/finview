"use client";

import { useEffect, useState, useTransition } from "react";
import { ativarNotificacoes, desativarNotificacoes } from "../acoes";

// Notificações neste navegador: suporte, permissão e inscrição no push.
// Usado em Minha conta e no passo de notificações das boas-vindas.

export type EstadoAparelho =
  | { tipo: "verificando" }
  | { tipo: "sem-suporte" }
  | { tipo: "instalar-ios" }
  | { tipo: "bloqueado" }
  | { tipo: "pronto"; endpoint: string | null };

// A chave pública VAPID chega como base64url; o navegador quer os bytes.
function chaveDoServidor(base64: string) {
  const normal = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(normal), (c) => c.charCodeAt(0));
}

// "Chrome no Android", "Safari no iPhone"... só para você reconhecer o aparelho na lista.
function nomeDoAparelho() {
  const ua = navigator.userAgent;
  const navegador = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Navegador";
  const sistema = /iPhone/.test(ua)
    ? "iPhone"
    : /iPad/.test(ua)
      ? "iPad"
      : /Android/.test(ua)
        ? "Android"
        : /Windows/.test(ua)
          ? "Windows"
          : /Mac OS X/.test(ua)
            ? "Mac"
            : /Linux/.test(ua)
              ? "Linux"
              : "outro sistema";
  return `${navegador} no ${sistema}`;
}

async function registrarServiceWorker() {
  return navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
}

/** Resultado de ativar/desativar: ok, ou a mensagem para mostrar. */
export type ResultadoAparelho = { ok: true } | { ok: false; mensagem: string };

export function useAparelho() {
  const [estado, setEstado] = useState<EstadoAparelho>({ tipo: "verificando" });
  const [ocupado, iniciar] = useTransition();

  useEffect(() => {
    (async () => {
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
      const instalado = window.matchMedia("(display-mode: standalone)").matches;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        // No iPhone o push só existe com o app instalado na tela de início.
        setEstado({ tipo: ios && !instalado ? "instalar-ios" : "sem-suporte" });
        return;
      }
      if (Notification.permission === "denied") {
        setEstado({ tipo: "bloqueado" });
        return;
      }
      const registro = await registrarServiceWorker();
      const inscricao = await registro.pushManager.getSubscription();
      setEstado({ tipo: "pronto", endpoint: inscricao?.endpoint ?? null });
    })().catch(() => setEstado({ tipo: "sem-suporte" }));
  }, []);

  /** Pede a permissão do navegador e inscreve este aparelho. */
  function ativar(aoTerminar: (r: ResultadoAparelho) => void) {
    iniciar(async () => {
      try {
        const permissao = await Notification.requestPermission();
        if (permissao !== "granted") {
          if (permissao === "denied") setEstado({ tipo: "bloqueado" });
          aoTerminar({ ok: false, mensagem: "Sem permissão, o FinView não consegue avisar." });
          return;
        }
        const registro = await registrarServiceWorker();
        await navigator.serviceWorker.ready;
        const inscricao =
          (await registro.pushManager.getSubscription()) ??
          (await registro.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: chaveDoServidor(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
          }));
        const r = await ativarNotificacoes(inscricao.toJSON(), nomeDoAparelho());
        if (!r.ok) {
          aoTerminar({ ok: false, mensagem: r.mensagem ?? "Não foi possível ativar." });
          return;
        }
        setEstado({ tipo: "pronto", endpoint: inscricao.endpoint });
        aoTerminar({ ok: true });
      } catch {
        aoTerminar({ ok: false, mensagem: "Não foi possível ativar as notificações neste navegador." });
      }
    });
  }

  /** Cancela a inscrição deste aparelho. */
  function desativar(aoTerminar: () => void) {
    iniciar(async () => {
      const registro = await navigator.serviceWorker.getRegistration();
      const inscricao = await registro?.pushManager.getSubscription();
      if (inscricao) {
        await desativarNotificacoes(inscricao.endpoint);
        await inscricao.unsubscribe();
      }
      setEstado({ tipo: "pronto", endpoint: null });
      aoTerminar();
    });
  }

  return { estado, ocupado, iniciar, ativar, desativar };
}
