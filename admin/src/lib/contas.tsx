import type { Conta } from "./tipos";
import { Selo } from "./ui";

/** Selo da situação da conta (bloqueada, sem confirmar o e-mail, sem boas-vindas). */
export function situacao(c: Conta) {
  if (c.bloqueado_ate) return <Selo tipo="critico">bloqueada</Selo>;
  if (!c.email_confirmado) return <Selo>e-mail não confirmado</Selo>;
  if (!c.boas_vindas_feitas) return <Selo>sem boas-vindas</Selo>;
  return <span className="text-muted-foreground">ok</span>;
}

export const formasDeLogin = (c: Conta) =>
  c.provedores.map((p) => (p === "email" ? "senha" : p === "google" ? "Google" : p)).join(", ") || "—";
