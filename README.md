# FinView

Controle financeiro pessoal para quem quer pagar todas as contas do mês em dia. O FinView reúne gastos avulsos, contas recorrentes, parcelamentos, financiamentos e impostos anuais (IPVA, IPTU), avisa quando algo está para vencer e mostra quanto ainda falta pagar.

Desenvolvido por Otávio Gasque.

## Funcionalidades

- **Boas-vindas:** no primeiro acesso, um passo a passo animado apresenta o FinView e configura a conta: moeda (real, euro, dólar ou qualquer outra ISO 4217), rendas, contas fixas, permissão de notificações e releitura dos Termos e da Política. Nada é gravado até a pessoa confirmar o resumo.
- **Moeda:** os valores aparecem na moeda escolhida (troca em Minha conta; não há conversão).
- **Início:** quanto falta pagar no mês, vencimentos agrupados por dia, pagamento em um toque (com "Desfazer") e gastos por categoria.
- **Renda:** salário e outras entradas mensais (ou avulsas, como 13º e freela), com valor variável para comissões. O início mostra quanto entra no mês e quanto sobra depois das contas; confirmar um recebimento é um toque.
- **Compromissos:** contas fixas, assinaturas, parcelamentos, financiamentos e consórcios, geradas automaticamente mês a mês. Dá para editar, quitar antecipadamente, cancelar (mantendo o histórico) ou excluir.
- **Contas anuais:** IPVA e IPTU com planejamento por ano (cota única ou parcelado) e uma comparação de qual opção compensa.
- **Ler boleto com IA:** envie a foto ou o PDF de um boleto ou conta e o formulário de novo gasto é preenchido (quem cobra, valor, vencimento, categoria e linha digitável) para você conferir e salvar. Opcional, com aviso de privacidade na primeira vez e limite de 10 leituras por dia.
- **Saldo devedor:** financiamentos e empréstimos com o saldo do banco e juros pela Tabela Price; cada parcela paga abate só a amortização.
- **Valor variável:** contas como luz e água nascem como estimativa e são confirmadas quando o valor real chega.
- **Catálogo:** checklist de ~90 contas comuns no Brasil, para nenhuma ficar de fora.
- **Lembretes:** notificações push (computador, Android e iPhone com o app instalado) 3 dias antes, na véspera, no dia e para contas atrasadas.
- **Agenda:** link `.ics` secreto para assinar os vencimentos no Google Agenda, Apple Calendar ou Outlook.
- **Conta:** login por e-mail e senha ou Google (o cadastro exige marcar o aceite dos Termos e da Política), recuperação de senha, exportação de todos os dados (JSON) e exclusão da conta.

## Tecnologias

- [Next.js 16](https://nextjs.org) (App Router, Server Actions, Turbopack) e React 19
- [Supabase](https://supabase.com): Postgres, autenticação, Storage (comprovantes cifrados) e `pg_cron`
- Tailwind CSS 4, componentes [shadcn/ui](https://ui.shadcn.com) e IBM Plex Sans/Mono
- Zod para validação, `web-push` para notificações
- [Gemini (Google AI Studio)](https://aistudio.google.com), plano gratuito, pelo SDK `@google/genai`: leitura de boletos com saída estruturada em JSON
- [Vitest](https://vitest.dev) para testes, com [PGlite](https://pglite.dev) para testar as migrations num Postgres em memória
- Hospedagem na [Vercel](https://vercel.com) (funções em `pdx1`, perto do banco em `us-west-2`)

## Segurança e privacidade

- **Criptografia na aplicação:** descrições, observações e nomes de categorias são cifrados com AES-256-GCM antes de chegar ao banco, com uma chave derivada para cada usuário (HKDF a partir de `FINVIEW_ENCRYPTION_KEY`). Valores e datas ficam em claro para os totais serem calculados no banco.
- **Row Level Security** em todas as tabelas: cada usuário só enxerga os próprios dados, inclusive dentro das funções SQL.
- **Senhas fortes** obrigatórias, cabeçalhos de segurança (HSTS, `X-Frame-Options`, `nosniff`) e sessões renovadas pelo `proxy.ts`, em cookies que o JavaScript da página não lê (`httpOnly`).
- **Verificação em duas etapas** opcional (app autenticador, TOTP), com código de recuperação. Quem exige é o banco: sem o código, o RLS não mostra nada de quem ativou (migrations 27 e 28).
- **Confirmação de identidade** para excluir a conta ou baixar os dados: a senha, ou entrar de novo com o Google em contas sem senha.
- **Registro de segurança e painel de administração:** logins, recusas, troca de senha, duas etapas, exportação e exclusão ficam em `eventos_seguranca` (180 dias). O painel ([`admin/`](admin/README.md)) é um app separado, sem a chave secreta: o banco só responde a administrador com duas etapas, e cada ação fica em `auditoria_admin` (migration 29).
- **Content-Security-Policy** em [`src/shared/csp.ts`](src/shared/csp.ts), por enquanto só observando (avisa no console, não bloqueia).
- **LGPD:** [Política de Privacidade](src/app/(legal)/privacidade/page.tsx) e [Termos de Uso](src/app/(legal)/termos/page.tsx) públicos, portabilidade (exportar dados) e eliminação (excluir conta) dentro do app.

> **Importante:** guarde a `FINVIEW_ENCRYPTION_KEY` num gerenciador de senhas. Sem ela, os textos cifrados ficam ilegíveis para sempre.

## Rodando localmente

Pré-requisitos: Node.js 22+ e um projeto no Supabase.

1. Instale as dependências:

   ```bash
   npm install
   ```

2. Copie `.env.example` para `.env.local` e preencha. Cada variável está explicada no próprio arquivo:

   | Variável | Para quê |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Conexão com o Supabase |
   | `NEXT_PUBLIC_SITE_URL` | Endereço do site (links de e-mail e da agenda) |
   | `FINVIEW_ENCRYPTION_KEY` | Chave mestra da criptografia (32 bytes em base64) |
   | `NEXT_PUBLIC_VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | Notificações push (`npx web-push generate-vapid-keys`) |
   | `CRON_SECRET` | Protege a rota do envio diário de lembretes |
   | `SUPABASE_SECRET_KEY` | Chave secreta do Supabase, usada só no servidor: envio diário, devolução de leituras com IA que falharam e limpeza dos arquivos de comprovantes excluídos (nunca com `NEXT_PUBLIC_`) |
   | `GEMINI_API_KEY` | Chave do Google AI Studio para ler boletos com IA ([criar](https://aistudio.google.com/apikey)). Só no servidor; sem ela o botão não aparece |
   | `GEMINI_MODEL` | Modelo "flash" gratuito usado na leitura (padrão: `gemini-3.6-flash`) |
   | `FINVIEW_EMAILS_DONO` | E-mail(s), separados por vírgula, de quem vê "Saúde do FinView" em Minha conta (crons e erros do servidor) e recebe o aviso de falha no celular |
   | `FINVIEW_URL_ADMIN` | Endereço do painel de administração ([`admin/`](admin/README.md)). Quem está em `public.administradores` vê o botão "Abrir painel de administração" em Minha conta |
   | `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Chave do site do Cloudflare Turnstile (captcha no cadastro, login e recuperação de senha). A chave secreta fica no painel do Supabase. Sem ela, o captcha não aparece |

3. Aplique as migrations no banco e gere os tipos:

   ```bash
   npx supabase link --project-ref <id-do-projeto>
   npx supabase db push --linked
   npm run db:types
   ```

4. Rode o servidor de desenvolvimento e abra [http://localhost:3000](http://localhost:3000):

   ```bash
   npm run dev
   ```

Para disparar os lembretes sem esperar o horário agendado:

```powershell
$s = (Select-String .env.local -Pattern '^CRON_SECRET=(.*)').Matches[0].Groups[1].Value
Invoke-RestMethod http://localhost:3000/api/cron/notificacoes -Headers @{ Authorization = "Bearer $s" }
```

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm run start` | Sobe o build de produção |
| `npm run lint` | ESLint |
| `npm run test` | Testes (Vitest); o Gemini é sempre simulado, nenhum teste chama a API |
| `npm run db:types` | Regenera `src/shared/db/database.ts` a partir do banco |

## Arquitetura

O FinView é um **monolito modular**: um único app Next.js, dividido em módulos de negócio com fronteiras explícitas.
A pasta [`admin/`](admin/README.md) é outro app (o painel de administração), com as próprias dependências; ela fica fora
do `tsconfig`, do ESLint e dos testes da raiz.

```
src/
  app/              só rotas (page, layout, route): compõem os módulos, sem regra de negócio
    (app)/          telas logadas: início, compromissos, lançamentos, renda, minha conta
    (auth)/         login, verificação em duas etapas, cadastro, recuperação de senha
    (legal)/        política de privacidade e termos de uso
    agenda/         link .ics da agenda (autenticado pelo token)
    api/cron/       envio diário dos lembretes (chamado pelo cron da Vercel)
    auth/           retorno do login com Google e dos links de e-mail
  modules/
    auth/           login, cadastro e senha (ações, validação e telas)
    categorias/     categorias do usuário e as categorias padrão
    compromissos/   contas fixas, parcelamentos e contas anuais; catálogo e cálculos financeiros
    lancamentos/    lançamentos do mês (pagar, editar, gasto avulso)
    leitura-ia/     leitura de boletos com o Gemini (só no servidor)
    renda/          rendas mensais e recebimentos
    notificacoes/   push, preferências de lembrete e agenda .ics
    conta/          exportação de dados e exclusão da conta (LGPD), verificação em duas etapas
    dashboard/      blocos que só existem na tela inicial
  shared/
    db/             clientes do Supabase e tipos gerados do banco
    componentes/    componentes do FinView (navegação, campos, valores, painéis)
    ui/             componentes base do shadcn/ui
    crypto.ts       criptografia por usuário
    csp.ts          Content-Security-Policy
    marca-assinada.ts  cookie assinado e com prazo (recuperação de senha, exportação)
    sessao.ts       usuário logado (getUsuario)
    formato.ts      moeda, datas e máscara de valor
    valores.ts      validação de valores em reais
  proxy.ts          renovação de sessão e proteção das rotas
supabase/
  migrations/       esquema do banco, funções, RLS e cron
tests/              testes do Vitest (regras do banco rodam no PGlite)
public/
  sw.js             service worker das notificações
  icones/           ícones do app instalável
```

### Regras dos módulos

Cada módulo tem a mesma forma: `dados.ts` (consultas, server-only), `validacoes.ts` (Zod), `acoes.ts` (server actions), `ui/` (componentes) e arquivos de domínio puro. De fora, só se usa a **API pública**:

| Import | O que expõe |
| --- | --- |
| `@/modules/<m>` | tipos e funções puras (seguro em componentes cliente) |
| `@/modules/<m>/server` | consultas ao banco (`server-only`) |
| `@/modules/<m>/acoes` | server actions |
| `@/modules/<m>/ui/<componente>` | componentes |

- Dentro de um módulo, imports relativos; entre módulos, só pela API pública.
- `shared/` não depende de módulos; módulos e `shared/` não dependem de `app/`.
- As dependências entre módulos não têm ciclos: `categorias` é a base; `lancamentos` usa `leitura-ia`; `compromissos` usa `lancamentos`; `dashboard` usa `lancamentos` e `renda`.

Essas regras são verificadas pelo `npm run lint` (`no-restricted-imports` em [eslint.config.mjs](eslint.config.mjs)). Os testes em `tests/` são caixa-branca e podem importar arquivos internos.

## Deploy

O projeto está pronto para a Vercel: importe o repositório, cadastre as variáveis do `.env.local` (com `NEXT_PUBLIC_SITE_URL` apontando para o endereço público) e atualize a Site URL e as Redirect URLs em **Supabase → Authentication → URL Configuration**. O [`vercel.json`](vercel.json) fixa a região das funções e agenda o envio dos lembretes todo dia às 8h (horário de Brasília).
