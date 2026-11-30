// Erros do Supabase (PostgREST e Storage) chegam como objetos simples, não como Error:
// lançados assim, a tela de erro e o terminal mostram só "{code: ..., message: ...}", sem
// a mensagem nem a linha de onde vieram. Esta função os transforma num Error de verdade.
//
// Em produção o Next não manda a mensagem para o navegador (só o "digest"), então detalhes
// do banco aparecem apenas nos logs do servidor.

type ErroSupabase = { message?: unknown; code?: unknown; details?: unknown; hint?: unknown };

/** "[42703] column x does not exist (detalhe: ...) (dica: ...)", com o original em `cause`. */
export function erroDoBanco(erro: unknown): Error {
  if (erro instanceof Error && !("code" in erro)) return erro;

  const e = (typeof erro === "object" && erro !== null ? erro : { message: String(erro) }) as ErroSupabase;
  const texto = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

  const partes = [
    texto(e.code) && `[${texto(e.code)}]`,
    texto(e.message) ?? "Erro do banco de dados sem mensagem",
    texto(e.details) && `(detalhe: ${texto(e.details)})`,
    texto(e.hint) && `(dica: ${texto(e.hint)})`,
  ].filter(Boolean);

  return new Error(partes.join(" "), { cause: erro });
}
