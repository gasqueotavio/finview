# Pendências do FinView

Backlog levantado numa revisão do projeto em 30/11/2026. Foco atual: **produto primeiro**, depois engenharia.
Ao concluir um item, marque `[x]`, anote o PR e mova-o para "Concluído".

## Produto

- [ ] **Cartão: o que ficou para depois do PR #7.** Lembretes e link de agenda por fatura (hoje avisam cada gasto do
      cartão); pôr no cartão um compromisso já cadastrado; estorno (fatura menor que a soma dos itens, hoje recusado);
      atalho para a fatura a partir do histórico. Mudar os dias do cartão não move o que já foi lançado (de propósito).

## Engenharia

- [ ] **Captcha no cadastro e na recuperação de senha.** `[auth.captcha]` está desligado no `supabase/config.toml`
      (o Supabase suporta Turnstile e hCaptcha).
- [ ] **Rotação da `FINVIEW_ENCRYPTION_KEY`.** O formato do texto cifrado já tem versão (`v1.`), mas a chave não:
      se ela vazar, não há como trocar sem perder os dados. Falta versionar a chave e um script de recifragem.

## Pendências que apareceram no caminho

- [ ] **Máscara nos campos de porcentagem.** Taxa de juros e rendimento anual ficaram sem máscara (a de reais não
      serve para eles). Uma máscara própria de porcentagem é opcional.
## Concluído

- [x] **Monitoramento de erros** (sem serviço externo: resumo do pg_cron, execuções do cron da Vercel e erros do
      servidor no banco por 30 dias; quadro "Saúde do FinView" e push para `FINVIEW_EMAILS_DONO`; migrations 19 e 20
      aplicadas em produção). PR #12. Falta definir `FINVIEW_EMAILS_DONO` na Vercel.
- [x] **Manutenção** (`db:types` só substitui os tipos se o CLI devolver; `npm audit fix` zerou as 12 vulnerabilidades
      moderadas; worktree `../finview-next` e branch `chore/next-16.4.6` removidas). PR #11.
- [x] **Testes do núcleo financeiro** (27 testes das funções de compromissos no PGlite e cálculos puros; 157 no
      total). PR #10.
- [x] **CI** (GitHub Actions: lint, tipos, testes e build em todo push e PR, sem segredos). PR #9.
- [x] **Erros do Supabase aparecem cortados na tela** (`erroDoBanco()` em `src/shared/db/erro.ts`; a tela de erro
      mostra a mensagem em desenvolvimento). PR #8.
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
