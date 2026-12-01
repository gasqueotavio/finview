/**
 * O pedido veio do próprio site? Para POSTs que mudam a sessão (ex.: confirmar o link do e-mail):
 * sem isso, outro site poderia enviar o formulário e logar a pessoa numa conta que não é dela.
 * Aceita o cabeçalho Sec-Fetch-Site (navegadores atuais) ou, na falta dele, o Origin.
 */
export function mesmaOrigem(cabecalhos: Headers, hostDoSite: string) {
  const site = cabecalhos.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origem = cabecalhos.get("origin");
  if (!origem) return false;
  try {
    return new URL(origem).host === hostDoSite;
  } catch {
    return false;
  }
}
