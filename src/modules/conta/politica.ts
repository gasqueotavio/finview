// Versão da Política de Privacidade e o aviso da última mudança relevante.
// A Política promete avisar no app quando mudar de forma relevante: quem já tinha conta
// vê o aviso uma vez; quem se cadastrou depois aceitou a versão nova no cadastro.
// Ao mudar a Política de forma relevante, atualize VERSAO_POLITICA e MUDANCA_POLITICA
// (e a vigência em src/app/(legal)/privacidade/page.tsx).

/** AAAA-MM-DD: a vigência da versão atual. */
export const VERSAO_POLITICA = "2026-11-30";

export const MUDANCA_POLITICA =
  "Agora, se você anexar um boleto ou comprovante a um gasto, o arquivo fica guardado com criptografia. É opcional: sem anexar, nada muda.";

/** Campo do user_metadata (Supabase Auth) com a versão que a pessoa já viu. */
export const CAMPO_VERSAO_VISTA = "politica_vista";

/** Mostra o aviso para quem tinha conta antes desta versão e ainda não o fechou. */
export function precisaAvisoPolitica(versaoVista: unknown, contaCriadaEm: string) {
  if (versaoVista === VERSAO_POLITICA) return false;
  return contaCriadaEm.slice(0, 10) < VERSAO_POLITICA;
}
