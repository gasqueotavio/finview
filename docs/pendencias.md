# Pendências do FinView

Backlog levantado numa revisão do projeto em 30/11/2026. Foco atual: **produto primeiro**, depois engenharia.
Ao concluir um item, marque `[x]`, anote o PR e mova-o para "Concluído".

## Produto

## Engenharia

## Pendências que apareceram no caminho

Sobras do QA do site inteiro (dezembro/2026), deixadas de fora de propósito nos lotes 1 a 4:

- [ ] **Dígito verificador** da linha digitável do boleto e CRC do Pix copia-e-cola. Hoje só o formato é conferido;
      validar o DV exige cuidado para não recusar código válido.
- [ ] **Envio duplicado de lembrete** se dois disparos do cron rodarem ao mesmo tempo (falta uma trava por envio).
- [ ] **Cartão, casos de borda:** fechamento em dia que não existe em fevereiro, fatura que vence no mesmo dia em que
      fecha e fatura de valor zero.
- [ ] **Compromissos no cartão criados antes da migration 22** não têm `data_cobranca`; conferir se algum ainda existe
      e preencher.

Erros antigos vistos no teste da proteção da conta (17/12/2026):

- [ ] **Minha conta: erro de hidratação (React #418)** no seletor de moeda. A lista vem do `Intl`, e o Node conhece moedas
      que o navegador não conhece (SLE, XCG, ZWG). Montar a lista no servidor e passar pronta para o componente.
- [ ] **`Date.now()` durante o prerender** no log do servidor, em todas as telas logadas: vem do cliente do Supabase
      (`_emitInitialSession`). As telas funcionam; falta ver se enche o monitoramento de erros.

Proteção dos dados (revisão de segurança de 17/12/2026), por prioridade:

- [ ] **Ligar a CSP de verdade.** Ela está só observando. Com o PR em produção, abrir o console do navegador e usar
      login com captcha, Google, leitura de boleto, comprovante em PDF e notificações; sem avisos de
      "Content-Security-Policy", trocar `CSP_SO_OBSERVA` para `false` em `src/shared/csp.ts`.
- [ ] **Verificação em duas etapas** (app autenticador/TOTP, opcional por conta): ligar no Supabase, telas de ativar e
      de digitar o código no login, e exigir `aal2` também no banco (RLS) para quem ativou. Definir como recuperar a
      conta de quem perde o aparelho.
- [ ] **Gemini no plano pago.** No gratuito, o Google pode usar o conteúdo dos boletos (nome, endereço). Depois de
      trocar, atualizar a seção 6 da Política e o aviso da primeira leitura.
- [ ] **Lembrete sem nome e valor por padrão** para contas novas (`mostrar_detalhes` nasce `true`; aparece na tela
      bloqueada). Não mudar a escolha de quem já usa.
- [ ] **Botão para retirar o aceite da leitura com IA** em Minha conta. Hoje é por e-mail; a LGPD (art. 8º, § 5º) pede
      um procedimento facilitado. A policy de exclusão em `ia_consentimentos` já existe.
- [ ] **Categoria padrão em texto puro:** `categorias.chave` (`saude`, `pets`...) liga cada gasto ao assunto, mesmo com o
      nome cifrado. Trocar por um HMAC por usuário (mexe na criação das categorias, no catálogo e na leitura com IA).
- [ ] **Exigir a confirmação também no banco:** a senha para excluir a conta é conferida no servidor do app; a função
      `excluir_minha_conta` ainda aceita qualquer sessão válida chamada direto pela API do Supabase.
- [ ] **Sessão mais curta:** o cookie dura até 400 dias (padrão do Supabase). Decidir um prazo de inatividade.
- [ ] **Fora do código:** verificação em duas etapas nas contas do Supabase, Vercel, GitHub e Google; cópia da
      `FINVIEW_ENCRYPTION_KEY` num gerenciador de senhas; conferir backup e regras de senha no painel do Supabase;
      roteiro de incidente (a ANPD dá 3 dias úteis para comunicar).

## Descartado

- **Rotação da `FINVIEW_ENCRYPTION_KEY`** (versionar a chave e recifrar os dados). Decisão do dono em 30/11/2026: não
  fazer. Se a chave vazar, não há como trocá-la sem perder os textos cifrados; guarde-a só no `.env.local` e na Vercel.

## Concluído

- [x] **Proteção da conta:** sessão fora do alcance do JavaScript (`httpOnly`); senha, ou novo login com Google, para
      excluir a conta e baixar os dados; CSP em modo de observação; `npm audit` zerado. Sem migration. PR a abrir.

- [x] **Boas-vindas no primeiro acesso** (passo a passo animado: o que é o FinView, moeda, rendas, contas fixas,
      notificações, releitura dos Termos/LGPD e resumo para confirmar; moeda da pessoa em todo o app, no push e na
      agenda; aceite obrigatório no cadastro e registro de cada aceite em `aceites_termos`; migration 24 aplicada em
      produção). Quem já usava o app também passa por elas (migration 25, aplicada em produção): vê o que já tem,
      nada é alterado ou apagado e o que já existe não pode ser cadastrado de novo. PR #26.

- [x] **QA do site inteiro**, em 4 lotes: cartão e dinheiro (PR #19), painel e datas (PR #20), conta e segurança
      (PR #21), anexos e o resto (PR #24: editar gasto pago não apaga mais o valor previsto nem o dia do pagamento;
      arquivo grande recusado antes de criar o gasto; fila de arquivos em lotes de 100; datas absurdas no histórico;
      formulários de pagamento mantêm o que foi digitado).

- [x] **Captcha no cadastro, login e recuperação de senha** (Cloudflare Turnstile; só aparece com
      `NEXT_PUBLIC_TURNSTILE_SITE_KEY`). PR #15. Para ligar: chave no `.env.local` e na Vercel, deploy, e só depois o
      captcha no painel do Supabase (antes disso, bloquearia o login).
- [x] **Cartão: melhorias** (estorno como crédito na fatura; lembretes e agenda por fatura; cartão em compromisso já
      cadastrado; "Ver fatura" a partir do histórico; migration 21 aplicada em produção). PR #14.
- [x] **Máscara nos campos de porcentagem** (taxa de juros e rendimento anual, com o "%" fixo). PR #13.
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
