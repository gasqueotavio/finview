# Pendências do FinView

Backlog levantado numa revisão do projeto em 30/11/2026. Foco atual: **produto primeiro**, depois engenharia.
Ao concluir um item, marque `[x]`, anote o PR e mova-o para "Concluído".

## Produto

- [ ] **Cartão: o que ficou para depois do PR #7.** Lembretes e link de agenda por fatura (hoje avisam cada gasto do
      cartão); pôr no cartão um compromisso já cadastrado; estorno (fatura menor que a soma dos itens, hoje recusado);
      atalho para a fatura a partir do histórico. Mudar os dias do cartão não move o que já foi lançado (de propósito).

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
      Já atrapalhou: um erro de runtime visto ao testar o PR #7 (depois da migration 18) ficou sem diagnóstico.
- [ ] **`npm audit`.** Vulnerabilidades moderadas em `hono`, `minimatch` e `shadcn` (dependências de ferramentas, não do
      app em execução). Avaliar `npm audit fix`.
- [ ] **Máscara nos campos de porcentagem.** Taxa de juros e rendimento anual ficaram sem máscara (a de reais não
      serve para eles). Uma máscara própria de porcentagem é opcional.
- [ ] **Limpeza local.** A pasta `../finview-next` (worktree usada para atualizar o Next, com uma cópia do `.env.local`)
      e a branch local `chore/next-16.4.6` não são mais necessárias: `git worktree remove ../finview-next` e
      `git branch -d chore/next-16.4.6`.

## Concluído

- [x] **Forma de pagamento / cartão de crédito** (cartões com fechamento e vencimento; gasto, parcelamento e
      assinatura no cartão entram na fatura certa; fatura como uma linha no início, paga de uma vez com ajuste;
      migration 18 aplicada em produção). PR #7.
- [x] **Aviso de mudança na Política de Privacidade** (faixa uma vez por conta, versão vista no `user_metadata`;
      precisa entrar em produção junto com o PR #5). PR #6.
- [x] **Comprovante e linha digitável** (código para pagamento com "Copiar código"; comprovantes cifrados no Storage,
      com o boleto lido pela IA já anexado; fila para apagar os arquivos excluídos; migrations 16 e 17 aplicadas em
      produção). PR #5.
- [x] **Histórico e busca** (tela `/lancamentos` com busca por texto e filtros de período, categoria e situação;
      "Por categoria" no início compara com o mês anterior). PR #4.
- [x] **Gerenciar categorias** (tela `/categorias`: criar, renomear, mudar a cor, arquivar, reativar e excluir; as
      padrão só podem ser arquivadas; arquivadas continuam aparecendo nas contas antigas). PR #3.
- [x] **Renda mensal e saldo do mês** (rendas recorrentes e avulsas, valor variável, "sobram R$ X depois das contas"
      no início). PR #2.
- [x] **Next.js 16.4.3 → 16.4.6** (vulnerabilidades moderadas; o `next dev` encerrava sozinho). PR #2.
- [x] **Projeto organizado como monolito modular** (`src/modules`, `src/shared`, fronteiras no ESLint). PR #1.
- [x] **Máscara de reais em todos os campos de valor** e correção do atalho "N" com preenchimento automático. PR #1.
