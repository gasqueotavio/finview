# FinView · Administração

Painel separado do FinView, para hospedar em outro endereço. Mostra só dados operacionais (contas, cadastros por dia,
último acesso, quem usa duas etapas, uso da leitura com IA, saúde das tarefas e erros, eventos de segurança) e faz quatro
ações de suporte: desligar a verificação em duas etapas, bloquear e desbloquear, encerrar sessões e excluir a conta a
pedido. Valores, descrições, categorias e comprovantes das pessoas nunca aparecem.

## Como a segurança funciona

- O painel **não tem a chave secreta** do Supabase: usa a chave pública e a sessão de quem entrou, como o app.
- Quem decide tudo é o banco (migration `20261217000029_painel_admin.sql`): cada função `admin_*` confere se a conta está
  em `public.administradores` **e** passou pela verificação em duas etapas nesta sessão (`aal2`). Sem isso, "Acesso negado".
- Entrar é com a conta Google (a mesma do FinView) e o código do app autenticador. A sessão dura até 8 horas depois
  do código.
- Entradas no painel (entrou, código errado, conta recusada) vão para o registro de segurança do FinView pela função
  `registrar_evento_painel` (migration 31), que só grava eventos da própria conta, com limite de frequência.
- Cada ação pede um motivo e fica em `auditoria_admin` (quem fez, em qual conta, quando e por quê). Excluir pede o e-mail
  da conta digitado. Não dá para agir na própria conta nem na de outro administrador.
- Visual: os mesmos tokens, fontes (IBM Plex) e componentes do FinView, copiados para `src/app/globals.css` e
  `src/lib/ui.tsx` (o painel é outro app e não importa da raiz). Mudou o tema do FinView? Copie para cá.
- Cabeçalhos: CSP estrita, `noindex`, sem `Referer`, sem abrir dentro de outro site, cookies `httpOnly` e `SameSite=Lax` (Strict quebraria a volta do login com Google).

## Colocar no ar (Vercel)

1. Na conta da Vercel onde está o FinView: **Add New → Project**, o mesmo repositório, **Root Directory: `admin`**.
2. Variáveis (as mesmas públicas do FinView): `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
   mais `NEXT_PUBLIC_FINVIEW_URL` (endereço do FinView, para o link de volta). **Não** cadastre a `SUPABASE_SECRET_KEY`.
3. No projeto do FinView na Vercel, cadastre `FINVIEW_URL_ADMIN` com o endereço do painel: o botão "Abrir painel de
   administração" aparece em Minha conta para quem é administrador. Faça um novo deploy do FinView depois.
4. No Supabase, em **Authentication → URL Configuration → Redirect URLs**, acrescente
   `https://<endereço-do-painel>/auth/callback` (sem isso o Google não volta para o painel).
5. Ative a verificação em duas etapas na sua conta, em Minha conta, no FinView.
6. Inclua sua conta como administradora, no SQL Editor do Supabase:

   ```sql
   insert into public.administradores (user_id)
   select id from auth.users where email = 'seu-email@exemplo.com';
   ```

   Para tirar alguém: `delete from public.administradores where user_id = '...';`

## Rodando localmente

```bash
cd admin
npm install
cp .env.example .env.local   # preencha com os valores públicos
npm run dev                  # http://localhost:3100
```

Checagens: `npm run typecheck` e `npm run build`. As regras do banco são testadas no FinView
(`tests/painel-admin-banco.test.ts`, com `npm test` na raiz).
