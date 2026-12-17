import "server-only";
import { cache } from "react";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { Database } from "@/shared/db/database";
import { createClient } from "@/shared/db/server";
import { gerarCodigoDeRecuperacao, hashDoCodigoDeRecuperacao } from "./codigos";

// Verificação em duas etapas (TOTP do Supabase Auth). Quem exige o código é o banco (migration
// 27): sem ele, as tabelas de quem ativou aparecem vazias. Aqui fica o que leva a pessoa à tela
// do código (/verificar) e o que ativa e desativa.

/** App autenticador já confirmado (o que ainda não foi confirmado não conta). */
export const fatorAtivo = (user: Pick<User, "factors"> | null | undefined) =>
  user?.factors?.find((f) => f.factor_type === "totp" && f.status === "verified") ?? null;

/** Esta sessão ainda precisa digitar o código? Na dúvida (erro), não: o banco barra de qualquer jeito. */
export async function faltaSegundoFator(supabase: SupabaseClient<Database>): Promise<boolean> {
  const { data } = await supabase.rpc("segundo_fator_ok");
  return data === false;
}

export type SegundoFator = { ativo: boolean; codigoCriadoEm: string | null };

/** Situação da conta logada, direto do Supabase Auth (o JWT não diz). Uma vez por requisição. */
export const obterSegundoFator = cache(async (): Promise<SegundoFator> => {
  const supabase = await createClient();
  const [{ data }, { data: codigo }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("codigos_recuperacao").select("criado_em").maybeSingle(),
  ]);
  return { ativo: fatorAtivo(data.user) !== null, codigoCriadoEm: codigo?.criado_em ?? null };
});

export type ResultadoCodigo = { ok: true } | { ok: false; mensagem: string };

/** Confere os 6 dígitos. Se certos, a sessão de `supabase` passa a valer como verificada (aal2). */
export async function conferirCodigo(supabase: SupabaseClient<Database>, fatorId: string, codigo: string): Promise<ResultadoCodigo> {
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: fatorId, code: codigo });
  if (!error) return { ok: true };
  if (error.code === "mfa_verification_failed") {
    return { ok: false, mensagem: "Código incorreto. Use o que está no app agora e confira se a hora do celular é automática." };
  }
  if (error.code === "over_request_rate_limit") return { ok: false, mensagem: "Muitas tentativas. Aguarde alguns minutos." };
  return { ok: false, mensagem: "Não foi possível conferir o código agora. Tente de novo." };
}

/** Cria (ou troca) o código de recuperação. O código só aparece agora; o banco guarda o hash. */
export async function trocarCodigoDeRecuperacao(supabase: SupabaseClient<Database>, userId: string): Promise<string | null> {
  const codigo = gerarCodigoDeRecuperacao();
  const { error } = await supabase
    .from("codigos_recuperacao")
    .upsert({ user_id: userId, hash: hashDoCodigoDeRecuperacao(codigo)!, criado_em: new Date().toISOString() }, { onConflict: "user_id" });
  return error ? null : codigo;
}

/** Desliga a verificação com o código de recuperação (quem perdeu o celular). */
export async function desligarComRecuperacao(supabase: SupabaseClient<Database>, texto: unknown): Promise<ResultadoCodigo> {
  const hash = hashDoCodigoDeRecuperacao(texto);
  const incorreto = { ok: false as const, mensagem: "Código de recuperação incorreto. São 16 letras e números." };
  if (!hash) return incorreto;
  const { data, error } = await supabase.rpc("usar_codigo_recuperacao", { p_hash: hash });
  if (error) return { ok: false, mensagem: "Não foi possível conferir o código agora. Tente de novo." };
  return data ? { ok: true } : incorreto;
}
