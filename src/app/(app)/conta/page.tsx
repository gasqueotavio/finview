import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArrowUpRight, CreditCard, LogOut, ShieldCheck, Tags } from "lucide-react";
import { confirmarComGoogle, sair } from "@/modules/auth/acoes";
import { GrupoFormulario } from "@/shared/componentes/campos";
import { Skeleton } from "@/shared/ui/skeleton";
import { outrasMoedas } from "@/shared/moeda";
import { getUsuario } from "@/shared/sessao";
import { obterLembretes } from "@/modules/notificacoes/server";
import { Agenda } from "@/modules/notificacoes/ui/agenda";
import { BaixarDados } from "@/modules/conta/ui/baixar-dados";
import { DuasEtapas } from "@/modules/conta/ui/duas-etapas";
import { ExcluirConta } from "@/modules/conta/ui/excluir-conta";
import { TrocarMoeda } from "@/modules/conta/ui/trocar-moeda";
import { obterAcessoAdmin, obterConfirmacao, obterMoeda, obterSegundoFator } from "@/modules/conta/server";
import { SaudeDoSistema } from "@/modules/monitoramento/ui/saude";
import { Notificacoes } from "@/modules/notificacoes/ui/notificacoes";

const botaoSecundario =
  "inline-flex h-9 w-fit items-center gap-2 rounded-md border bg-card px-3 text-sm font-medium transition-colors hover:bg-muted";

export default function ContaPage() {
  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <h1 className="text-2xl font-semibold tracking-[-0.02em]">Minha conta</h1>

      <div className="flex flex-col">
        <GrupoFormulario titulo="Acesso">
          <Suspense fallback={<Skeleton className="h-5 w-56 rounded-sm" />}>
            <Email />
          </Suspense>
          <div className="flex flex-wrap gap-2">
            <Link href="/esqueci-senha" className={botaoSecundario}>
              Trocar senha
            </Link>
            <form action={sair}>
              <button className={botaoSecundario}>
                <LogOut className="size-4" />
                Sair
              </button>
            </form>
          </div>
        </GrupoFormulario>

        {/* Só aparece para quem está em public.administradores. */}
        <Suspense fallback={null}>
          <Administracao />
        </Suspense>

        <GrupoFormulario titulo="Verificação em duas etapas" descricao="Protege sua conta mesmo se alguém descobrir sua senha.">
          <Suspense fallback={<Skeleton className="h-16 w-full max-w-sm rounded-md" />}>
            <SegundaEtapa />
          </Suspense>
        </GrupoFormulario>

        <Suspense
          fallback={
            <div className="flex flex-col gap-4 border-t py-6" aria-busy aria-label="Carregando">
              <Skeleton className="h-20 rounded-lg" />
              <Skeleton className="h-16 rounded-lg" />
            </div>
          }
        >
          <Lembretes />
        </Suspense>

        <GrupoFormulario titulo="Moeda" descricao="Em que moeda os valores aparecem para você.">
          <Suspense fallback={<Skeleton className="h-10 w-full max-w-sm rounded-md" />}>
            <Moeda />
          </Suspense>
        </GrupoFormulario>

        <GrupoFormulario titulo="Organização" descricao="Categorias dos gastos e cartões de crédito com o dia da fatura.">
          <div className="flex flex-wrap gap-2">
            <Link href="/categorias" className={botaoSecundario}>
              <Tags className="size-4" />
              Categorias
            </Link>
            <Link href="/cartoes" className={botaoSecundario}>
              <CreditCard className="size-4" />
              Cartões
            </Link>
          </div>
        </GrupoFormulario>

        <GrupoFormulario
          titulo="Seus dados"
          descricao="Um arquivo com tudo o que você cadastrou, já decifrado. É o seu direito de portabilidade pela LGPD."
        >
          <Suspense fallback={<Skeleton className="h-9 w-56 rounded-md" />}>
            <Baixar />
          </Suspense>
        </GrupoFormulario>

        <GrupoFormulario titulo="Privacidade" descricao="Como tratamos seus dados, de acordo com a LGPD.">
          <div className="flex flex-col gap-2 text-sm">
            <Link href="/privacidade" className="inline-flex w-fit items-center gap-1 font-medium underline-offset-4 hover:underline">
              Política de Privacidade
              <ArrowUpRight className="size-3.5" />
            </Link>
            <Link href="/termos" className="inline-flex w-fit items-center gap-1 font-medium underline-offset-4 hover:underline">
              Termos de Uso
              <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
        </GrupoFormulario>

        <GrupoFormulario
          titulo="Excluir conta"
          descricao="Apaga sua conta e todos os seus dados na hora. Não dá para desfazer."
        >
          <Suspense fallback={<Skeleton className="h-9 w-44 rounded-md" />}>
            <Excluir />
          </Suspense>
        </GrupoFormulario>

        {/* Só aparece para o dono (FINVIEW_EMAILS_DONO); para os demais, não renderiza nada. */}
        <Suspense fallback={null}>
          <SaudeDoSistema />
        </Suspense>
      </div>
    </div>
  );
}

async function Email() {
  await connection();
  const usuario = await getUsuario();
  return (
    <p className="text-sm">
      <span className="text-muted-foreground">Conectado como </span>
      <span className="font-medium">{usuario.email}</span>
    </p>
  );
}

async function Administracao() {
  await connection();
  const acesso = await obterAcessoAdmin();
  if (!acesso) return null;
  return (
    <GrupoFormulario
      titulo="Administração"
      descricao="O painel abre em outro endereço, com login próprio (Google e código do app autenticador), válido por 8 horas."
    >
      {acesso.url ? (
        <a href={acesso.url} className={botaoSecundario}>
          <ShieldCheck className="size-4" />
          Abrir painel de administração
          <ArrowUpRight className="size-3.5" />
        </a>
      ) : (
        <p className="text-sm text-muted-foreground">
          Configure <code>FINVIEW_URL_ADMIN</code> com o endereço do painel para o botão aparecer aqui.
        </p>
      )}
      {!acesso.duasEtapas && (
        <p className="text-sm text-muted-foreground">
          O painel exige a verificação em duas etapas: ative logo abaixo antes de entrar.
        </p>
      )}
    </GrupoFormulario>
  );
}

async function SegundaEtapa() {
  await connection();
  const [{ ativo, codigoCriadoEm }, confirmacao] = await Promise.all([obterSegundoFator(), obterConfirmacao()]);
  return <DuasEtapas ativo={ativo} temCodigo={codigoCriadoEm !== null} {...confirmacao} entrarDeNovo={confirmarComGoogle} />;
}

// As duas ações pedem a senha (ou entrar de novo com o Google, se a conta não tem senha).
async function Baixar() {
  await connection();
  return <BaixarDados {...await obterConfirmacao()} entrarDeNovo={confirmarComGoogle} />;
}

async function Excluir() {
  await connection();
  return <ExcluirConta {...await obterConfirmacao()} entrarDeNovo={confirmarComGoogle} />;
}

async function Lembretes() {
  await connection();
  const { preferencias, aparelhos, agendaCriadaEm } = await obterLembretes();
  return (
    <>
      <GrupoFormulario
        titulo="Notificações"
        descricao="Lembretes de vencimento no celular ou no computador, todo dia de manhã."
      >
        <Notificacoes preferencias={preferencias} aparelhos={aparelhos} />
      </GrupoFormulario>
      <GrupoFormulario
        titulo="Google Agenda"
        descricao="Um link secreto com seus vencimentos, para assinar no Google Agenda, Apple Calendar ou Outlook."
      >
        <Agenda criadaEm={agendaCriadaEm} />
      </GrupoFormulario>
    </>
  );
}

async function Moeda() {
  await connection();
  return <TrocarMoeda moeda={await obterMoeda()} outras={outrasMoedas()} />;
}
