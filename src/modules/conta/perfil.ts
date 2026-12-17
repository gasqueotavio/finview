import "server-only";
import { cache } from "react";
import { createClient } from "@/shared/db/server";
import { MOEDA_PADRAO, moedaValida } from "@/shared/moeda";
import { faltaSegundoFator } from "./segundo-fator";

export type Perfil = {
  moeda: string;
  /** Já passou pelas boas-vindas (contas de antes delas já vêm marcadas pela migration 24). */
  boasVindasConcluidas: boolean;
  /** Ativou a verificação em duas etapas e ainda não digitou o código nesta sessão. */
  faltaCodigo: boolean;
};

/**
 * Perfil de quem está logado, uma consulta por requisição (o layout e a página dividem).
 * Sem linha = conta nova (ainda vai passar pelas boas-vindas) ou falta o código da verificação em
 * duas etapas (o banco esconde tudo); só nesse caso faz outra consulta. Se o banco falhar, devolve
 * null; quem chama não deve mandar a pessoa para as boas-vindas por causa disso.
 */
export const obterPerfil = cache(async (): Promise<Perfil | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("perfis").select("moeda, onboarding_concluido_em").maybeSingle();
  if (error) return null;
  return {
    moeda: data && moedaValida(data.moeda) ? data.moeda : MOEDA_PADRAO,
    boasVindasConcluidas: Boolean(data?.onboarding_concluido_em),
    faltaCodigo: data === null && (await faltaSegundoFator(supabase)),
  };
});

/** Moeda da pessoa logada (real se ainda não escolheu ou se a leitura falhar). */
export async function obterMoeda(): Promise<string> {
  return (await obterPerfil())?.moeda ?? MOEDA_PADRAO;
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * Para onde ir depois de entrar: o código da verificação em duas etapas, se falta; as boas-vindas
 * no primeiro acesso; senão o início.
 * Recebe o cliente que acabou de criar a sessão (um cliente novo, lido dos cookies, ainda
 * não a enxerga e acharia que toda conta é nova). Na dúvida (erro), vai para o início:
 * o layout das telas logadas confere de novo.
 */
export async function destinoDepoisDeEntrar(supabase: Supabase, userId: string): Promise<"/verificar" | "/boas-vindas" | "/dashboard"> {
  const { data, error } = await supabase.from("perfis").select("onboarding_concluido_em").eq("user_id", userId).maybeSingle();
  if (error) return "/dashboard";
  if (!data && (await faltaSegundoFator(supabase))) return "/verificar";
  return data?.onboarding_concluido_em ? "/dashboard" : "/boas-vindas";
}

/** Grava a moeda (e, se pedido, o fim das boas-vindas). Cria o perfil se ainda não existe. */
export async function gravarPerfil(supabase: Supabase, userId: string, dados: { moeda: string; concluirBoasVindas?: boolean }) {
  const { error } = await supabase.from("perfis").upsert(
    {
      user_id: userId,
      moeda: dados.moeda,
      ...(dados.concluirBoasVindas && { onboarding_concluido_em: new Date().toISOString() }),
    },
    { onConflict: "user_id" },
  );
  return !error;
}

/**
 * Registra o aceite dos Termos e da Política vigentes. O do cadastro (guardado no
 * user_metadata, ver CAMPO_ACEITE_CADASTRO) entra junto, com a data em que foi marcado.
 */
export async function registrarAceites(
  supabase: Supabase,
  userId: string,
  aceites: { origem: "cadastro" | "boas_vindas"; termos: string; politica: string; em?: string }[],
) {
  const { error } = await supabase.from("aceites_termos").insert(
    aceites.map((a) => ({
      user_id: userId,
      origem: a.origem,
      termos_versao: a.termos,
      politica_versao: a.politica,
      ...(a.em && { aceito_em: a.em }),
    })),
  );
  return !error;
}
