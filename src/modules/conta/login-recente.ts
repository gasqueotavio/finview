// Regras puras da confirmação de identidade (ver identidade.ts).

/** Depois de entrar de novo com o Google, quanto tempo a confirmação vale. */
export const MINUTOS_LOGIN_RECENTE = 10;

/** Folga para relógios um pouco diferentes entre o Supabase e o servidor. */
const FOLGA_S = 60;

/** Como a pessoa prova que é ela: a senha, ou entrar de novo com o Google se a conta não tem senha. */
export type MetodoConfirmacao = "senha" | "google";

export function metodoDe(provedores: unknown): MetodoConfirmacao {
  if (!Array.isArray(provedores)) return "senha";
  return provedores.includes("google") && !provedores.includes("email") ? "google" : "senha";
}

/**
 * Esta sessão entrou com o Google nos últimos minutos? Lê o "amr" do JWT (assinado pelo
 * Supabase): a hora é a do login, não a da renovação automática do token.
 */
export function entrouComGoogleAgora(amr: unknown, agora = Date.now()) {
  if (!Array.isArray(amr)) return false;
  const agoraS = agora / 1000;
  return amr.some((e) => {
    const { method, timestamp } = (e ?? {}) as { method?: unknown; timestamp?: unknown };
    if (method !== "oauth" || typeof timestamp !== "number") return false;
    return timestamp <= agoraS + FOLGA_S && agoraS - timestamp <= MINUTOS_LOGIN_RECENTE * 60;
  });
}
