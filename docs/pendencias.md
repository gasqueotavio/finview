# Pendências do FinView

Backlog levantado numa revisão do projeto em 30/11/2026. Foco atual: **produto primeiro**, depois engenharia.
Ao concluir um item, marque `[x]`, anote o PR e mova-o para "Concluído".

## Produto

- [ ] **Gerenciar categorias.** Hoje só existem as categorias padrão (`modules/categorias/padrao.ts`); não há tela nem
      action para criar, renomear, mudar a cor, arquivar ou excluir. O banco já suporta (`categorias.arquivada`, nome
      cifrado em `nome_enc`). Cuidado: excluir uma categoria vira `categoria_id = null` nos lançamentos e compromissos
      (`on delete set null`), então arquivar costuma ser melhor que excluir.
- [ ] **Histórico e busca.** O início navega mês a mês (`?mes=AAAA-MM`), mas falta uma lista de lançamentos com filtros
      (categoria, situação, período, texto) e um comparativo entre meses ("gastei mais com mercado que no mês passado?").
      As descrições são cifradas na aplicação, então a busca por texto precisa acontecer depois de decifrar, no servidor,
      e não no SQL.
- [ ] **Comprovante e linha digitável.** A leitura com IA preenche o gasto, mas descarta o arquivo, e a linha digitável
      vai parar no campo de observação. Ideias: guardar o comprovante (Supabase Storage, cifrado, com limite de tamanho),
      campo próprio para a linha digitável ou o Pix copia e cola e um botão "copiar código" na hora de pagar.
      Atualizar a Política de Privacidade se passar a guardar arquivos.
- [ ] **Forma de pagamento / cartão de crédito.** Gasto feito no cartão e a fatura do cartão são lançamentos soltos, e
      é fácil contar o mesmo dinheiro duas vezes. Ideia: cadastrar cartões (dia de fechamento e de vencimento) e um
      gasto "no cartão X" entra na fatura do mês certo em vez de virar uma conta própria.

## Engenharia

- [ ] **CI.** Não há `.github/workflows`. Rodar `npm run lint`, `npm test` e `npm run build` em todo push e PR.
- [ ] **Testes do núcleo financeiro.** A renda tem testes (`tests/renda.test.ts`, `resumo-renda`, `mascara-valor`), mas
      compromissos continuam com pouca cobertura: geração das recorrências, quitação antecipada, cancelamento, contas
      anuais, Tabela Price e saldo devedor (`tests/financeiro.test.ts` é pequeno). As regras do banco podem ser testadas
      no PGlite (`tests/banco.ts`).
- [ ] **Monitoramento de erros.** Não há Sentry nem nada parecido. Se os crons (`pg_cron` das recorrências e da renda,
      lembretes na Vercel) falharem, ninguém fica sabendo. No mínimo, registrar a última execução e avisar quando falhar.
- [ ] **Captcha no cadastro e na recuperação de senha.** `[auth.captcha]` está desligado no `supabase/config.toml`
      (o Supabase suporta Turnstile e hCaptcha).
- [ ] **Rotação da `FINVIEW_ENCRYPTION_KEY`.** O formato do texto cifrado já tem versão (`v1.`), mas a chave não:
      se ela vazar, não há como trocar sem perder os dados. Falta versionar a chave e um script de recifragem.

## Pendências que apareceram no caminho

- [ ] **`db:types` esvazia os tipos quando falha.** O `>` do script trunca `src/shared/db/database.ts` antes de o
      comando rodar; se o Supabase CLI der erro (ex.: 403 de permissão), o arquivo fica vazio. Gravar num arquivo
      temporário e só substituir se der certo. Para recuperar: `git checkout -- src/shared/db/database.ts`.
- [ ] **Erros do Supabase aparecem cortados na tela.** As funções de dados fazem `throw error` com o objeto do
      PostgREST, e a tela de erro mostra só `{code: ..., message: ...}`. Lançar `new Error(error.message, { cause })`.
- [ ] **`npm audit`.** Vulnerabilidades moderadas em `hono`, `minimatch` e `shadcn` (dependências de ferramentas, não do
      app em execução). Avaliar `npm audit fix`.
- [ ] **Máscara nos campos de porcentagem.** Taxa de juros e rendimento anual ficaram sem máscara (a de reais não
      serve para eles). Uma máscara própria de porcentagem é opcional.
- [ ] **Limpeza local.** A pasta `../finview-next` (worktree usada para atualizar o Next, com uma cópia do `.env.local`)
      e a branch local `chore/next-16.4.6` não são mais necessárias: `git worktree remove ../finview-next` e
      `git branch -d chore/next-16.4.6`.

## Concluído

- [x] **Renda mensal e saldo do mês** (rendas recorrentes e avulsas, valor variável, "sobram R$ X depois das contas"
      no início). PR #2.
- [x] **Next.js 16.4.3 → 16.4.6** (vulnerabilidades moderadas; o `next dev` encerrava sozinho). PR #2.
- [x] **Projeto organizado como monolito modular** (`src/modules`, `src/shared`, fronteiras no ESLint). PR #1.
- [x] **Máscara de reais em todos os campos de valor** e correção do atalho "N" com preenchimento automático. PR #1.
