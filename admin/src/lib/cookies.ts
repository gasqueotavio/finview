// Opções dos cookies da sessão, usadas pelo cliente das páginas e pelo proxy.

export const opcoesDosCookies = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  // Lax, não Strict: a volta do Google (accounts.google.com → Supabase → /auth/callback) é uma
  // navegação vinda de outro site, e com Strict o navegador não manda o cookie do PKCE e o login
  // falha. As ações do painel continuam protegidas: server actions só aceitam a mesma origem.
  sameSite: "lax" as const,
  path: "/",
};
