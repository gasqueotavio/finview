# FinView

Controle financeiro pessoal (Next.js 16 + Supabase). Visão geral, funcionalidades, variáveis de ambiente e a
**arquitetura** (monolito modular) estão no [README](README.md): leia a seção "Arquitetura" antes de criar arquivos.

## Pendências

O backlog está em [docs/pendencias.md](docs/pendencias.md). Foco atual: **produto primeiro**. Ao concluir um item,
atualize o arquivo (marque `[x]`, anote o PR e mova para "Concluído").

## Regras do projeto

- **Código em português** (nomes de arquivos, funções, variáveis e mensagens), como no resto do projeto.
- **Fronteiras de módulo:** de fora de `src/modules/<m>` importe só a API pública (`@/modules/<m>`, `/server`,
  `/acoes`, `/ui/<componente>`); `src/shared` não depende de módulos; `src/app` só tem rotas. O ESLint barra o resto.
- **Textos digitados pelo usuário são cifrados** antes de ir ao banco (`cifrar`/`decifrar` de `@/shared/crypto`, colunas
  `*_enc`). Valores e datas ficam em claro para os totais. Toda tabela nova tem `user_id`, RLS e FKs compostas
  `(id, user_id)`; siga o padrão das migrations existentes e inclua a tabela em `modules/conta/exportacao.ts` (LGPD).
- **Valores em reais:** use `CampoValor` (valor grande do formulário) ou `InputValor` (campo normal) de
  `@/shared/componentes/campo-valor`; nunca um `<Input>` puro. No servidor, valide com `valorEmReais` de `@/shared/valores`.
- **Testes:** `npm test` (Vitest). Regras do banco são testadas com as migrations rodando no PGlite (`tests/banco.ts`);
  migrations com `cron` ou `storage` no nome são puladas lá (o PGlite não tem `pg_cron` nem o schema `storage`), então
  deixe `cron.schedule` e buckets/policies do Storage em migrations separadas.

## Cuidados

- **Antes de dizer que terminou:** `npx tsc --noEmit`, `npm run lint` e `npm test`.
- **`npm run db:types` esvazia `src/shared/db/database.ts` se falhar** (ex.: 403 do Supabase CLI). Confira o arquivo
  depois de rodar; para recuperar, `git checkout -- src/shared/db/database.ts`.
- **Migrations:** `npx supabase db push --linked` aplica no banco de produção (é o mesmo banco do `next dev`). O
  usuário autorizou aplicar por padrão: assim que uma migration nova passar em `npm test`, aplique, regenere os tipos
  (num arquivo temporário; ver o item acima) e diga no resumo o que foi aplicado. Antes, confira com
  `npx supabase migration list --linked` o que está pendente, e não aplique nada que apague dados sem perguntar.
- **Erro estranho no navegador depois de mover arquivos** (componente `undefined`, `Module not found` de um caminho
  que não existe mais): é o cache do `next dev`. Pare o servidor, apague `.next` e suba de novo.
- **`AGENTS.md`** é gerado e regravado pelo `next dev`; não coloque instruções do projeto nele, só aqui.
