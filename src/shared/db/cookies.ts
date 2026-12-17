// Cookies da sessão do Supabase. O padrão da biblioteca deixa o JavaScript da página ler a
// sessão (httpOnly: false), porque ela supõe um cliente do Supabase no navegador. O FinView só
// usa o Supabase no servidor: com httpOnly, um script malicioso na página não copia a sessão.
// (Se um dia houver createBrowserClient, ele não vai enxergar estes cookies.)
export const opcoesDosCookiesDeSessao = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};
