import "server-only";
import { createClient } from "@/shared/db/server";
import { listarCompromissos, modelosCadastrados } from "@/modules/compromissos/server";
import { listarRendas } from "@/modules/renda/server";
import type { Existentes } from "./existentes";

/** Primeiro nome para a saudação (vem do Google; no cadastro por e-mail não há nome). */
export async function primeiroNome(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const meta = data?.claims?.user_metadata as Record<string, unknown> | undefined;
  const nome = [meta?.given_name, meta?.full_name, meta?.name].find((n): n is string => typeof n === "string" && n.trim() !== "");
  return nome ? nome.trim().split(/\s+/)[0].slice(0, 40) : null;
}

/** Rendas e compromissos ativos que a pessoa já tem (só leitura). */
export async function cadastroAtual(): Promise<Existentes> {
  const [rendas, compromissos, modelos] = await Promise.all([listarRendas(), listarCompromissos(), modelosCadastrados()]);
  return {
    rendas: rendas
      .filter((r) => r.encerradaEm === null)
      .map((r) => ({ descricao: r.descricao, valor: r.valor, dia: r.dia, variavel: r.valorVariavel })),
    compromissos: compromissos
      .filter((c) => c.status === "ativo")
      .map((c) => ({ descricao: c.descricao, valor: c.valorParcela, variavel: c.valorVariavel, mensal: c.frequencia === "mensal" })),
    modelos: [...modelos],
  };
}
