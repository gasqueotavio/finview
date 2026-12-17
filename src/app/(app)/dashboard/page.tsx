import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, CircleCheck } from "lucide-react";
import { Skeleton } from "@/shared/ui/skeleton";
import { listarCategorias } from "@/modules/categorias/server";
import { listarCartoes } from "@/modules/cartoes/server";
import { listarLancamentosDoMes, resumoDoMes, saidasPorMes } from "@/modules/lancamentos/server";
import { entradasPorMes, listarRecebimentosDoMes, listarRendas } from "@/modules/renda/server";
import { mesDaUrl, mesesAoRedor, montarBalanco } from "@/modules/dashboard";
import { BalancoDoMes } from "@/modules/dashboard/ui/balanco-mes";
import { GraficoMeses } from "@/modules/dashboard/ui/grafico-meses";
import { resumirRenda } from "@/modules/renda";
import { agruparFaturas } from "@/modules/lancamentos";
import { hojeEmBrasilia, somarMeses } from "@/shared/formato";
import { ContasAnuais } from "@/modules/compromissos/ui/contas-anuais";
import { DestaqueDoMes } from "@/modules/dashboard/ui/destaque-mes";
import { GastosPorCategoria } from "@/modules/lancamentos/ui/gastos-categoria";
import { ListaContas, type CategoriaResumida } from "@/modules/lancamentos/ui/lista-contas";
import type { CartaoResumido } from "@/modules/lancamentos/ui/folha-fatura";
import { RendaDoMes } from "@/modules/renda/ui/renda-do-mes";
import { obterMoeda } from "@/modules/conta/server";

const nomeDoMes = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" });
const nomeDoMesAno = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });

export default function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  return (
    <Suspense fallback={<Esqueleto />}>
      <Conteudo searchParams={searchParams} />
    </Suspense>
  );
}

async function Conteudo({ searchParams }: Pick<PageProps<"/dashboard">, "searchParams">) {
  await connection();
  const hoje = hojeEmBrasilia();
  const { mes: mesParam, senha, fatura, "boas-vindas": boasVindas } = await searchParams;
  // ?mes=AAAA-MM; sem parâmetro (ou inválido), mês atual
  const referencia = mesDaUrl(mesParam, hoje);
  const [ano, mes] = referencia.split("-").map(Number);
  const mesAtual = referencia === hoje.slice(0, 7);
  const dataRef = new Date(`${referencia}-01T00:00:00Z`);
  const mesAnterior = somarMeses(`${referencia}-01`, -1);
  const [anoAnterior, numMesAnterior] = mesAnterior.split("-").map(Number);

  // Mês a mês: 5 meses antes, o escolhido e 2 depois (previsão).
  const meses = mesesAoRedor(referencia, 5, 2);
  const periodo = [`${meses[0]}-01`, `${meses.at(-1)}-01`] as const;

  const [resumo, lancamentos, lancamentosAnteriores, listaCategorias, recebimentos, rendas, listaCartoes, entradas, saidas, moeda] = await Promise.all([
    resumoDoMes(ano, mes),
    listarLancamentosDoMes(ano, mes),
    // Para comparar os gastos por categoria com o mês anterior.
    listarLancamentosDoMes(anoAnterior, numMesAnterior),
    // Com as arquivadas: contas antigas continuam mostrando nome e cor.
    listarCategorias({ incluirArquivadas: true }),
    listarRecebimentosDoMes(ano, mes),
    listarRendas(),
    // Com os arquivados: as faturas antigas continuam com nome e cor.
    listarCartoes({ incluirArquivados: true }),
    entradasPorMes(...periodo),
    saidasPorMes(...periodo),
    obterMoeda(),
  ]);
  const balanco = montarBalanco(meses, entradas, saidas, hoje);
  // O mês escolhido é o 6º da janela (5 antes); o find é só para não depender disso.
  const balancoDoMes = balanco.find((m) => m.mes === referencia) ?? balanco[5];
  // Em atraso: uma fatura atrasada conta como uma conta, não uma por compra.
  const atrasados = agruparFaturas(lancamentos.filter((l) => l.situacao === "atrasado"));
  const contasAtrasadas = atrasados.soltos.length + atrasados.faturas.length;
  const resumoRenda = resumirRenda(recebimentos);
  const cartoes: Record<string, CartaoResumido> = Object.fromEntries(
    listaCartoes.map((c) => [c.id, { nome: c.nome, cor: c.cor, diaFechamento: c.diaFechamento, diaVencimento: c.diaVencimento }]),
  );
  const categorias: Record<string, CategoriaResumida> = Object.fromEntries(
    listaCategorias.map((c) => [c.id, { chave: c.chave, nome: c.nome, cor: c.cor, arquivada: c.arquivada }]),
  );

  return (
    <div className="flex flex-col gap-8 md:gap-10">
      <SeletorDeMes referencia={referencia} rotulo={nomeDoMesAno.format(dataRef)} mesAtual={mesAtual} />

      {boasVindas === "1" && (
        <p
          role="status"
          className="-mt-4 flex items-center gap-2 border-l-2 border-sucesso py-0.5 pl-3 text-sm text-sucesso animate-in fade-in slide-in-from-left-2 duration-500"
        >
          <CircleCheck className="size-4" />
          Tudo pronto. Suas contas e rendas já estão no mês; marque como pagas conforme for pagando.
        </p>
      )}

      {senha === "alterada" && (
        <p role="status" className="-mt-4 flex items-center gap-2 border-l-2 border-sucesso py-0.5 pl-3 text-sm text-sucesso">
          <CircleCheck className="size-4" />
          Senha alterada. Os outros aparelhos foram desconectados.
        </p>
      )}

      {/* Painel: como o mês está (ou fechou) e a sobra dos meses ao redor. */}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-12">
        <BalancoDoMes mes={balancoDoMes} temRenda={rendas.length > 0} />
        <GraficoMeses meses={balanco} selecionado={referencia} moeda={moeda} />
      </div>

      <DestaqueDoMes
        nomeDoMes={nomeDoMes.format(dataRef)}
        resumo={resumo}
        contasAtrasadas={contasAtrasadas}
      />

      {/* Desktop: vencimentos à esquerda, análise do mês à direita */}
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-12">
        <div className="flex min-w-0 flex-col gap-8">
          <ListaContas
            // Remonta ao trocar de fatura pelo link, para abrir a nova.
            key={typeof fatura === "string" ? fatura : undefined}
            lancamentos={lancamentos}
            categorias={categorias}
            cartoes={cartoes}
            hoje={hoje}
            faturaInicial={typeof fatura === "string" && /^[0-9a-f-]{36}:\d{4}-\d{2}-\d{2}$/.test(fatura) ? fatura : undefined}
          />
        </div>
        <aside className="flex min-w-0 flex-col gap-10">
          <RendaDoMes recebimentos={recebimentos} resumo={resumoRenda} temRenda={rendas.length > 0} hoje={hoje} />
          <GastosPorCategoria
            moeda={moeda}
            lancamentos={lancamentos}
            categorias={categorias}
            mes={referencia}
            anterior={
              lancamentosAnteriores.length > 0
                ? { nome: nomeDoMes.format(new Date(`${mesAnterior}T00:00:00Z`)), lancamentos: lancamentosAnteriores }
                : undefined
            }
          />
          {mesAtual && <ContasAnuais hoje={hoje} />}
        </aside>
      </div>
    </div>
  );
}

function SeletorDeMes({ referencia, rotulo, mesAtual }: { referencia: string; rotulo: string; mesAtual: boolean }) {
  const anterior = somarMeses(`${referencia}-01`, -1).slice(0, 7);
  const proximo = somarMeses(`${referencia}-01`, 1).slice(0, 7);
  const botao =
    "flex size-8 items-center justify-center rounded-md border bg-card text-muted-foreground transition-colors hover:text-foreground";

  return (
    <div className="flex items-center justify-between gap-4">
      <h1 className="text-2xl font-semibold tracking-[-0.02em] first-letter:uppercase">{rotulo}</h1>
      <div className="flex items-center gap-1.5">
        {!mesAtual && (
          <Link
            href="/dashboard"
            className="mr-1 flex h-8 items-center rounded-md border bg-card px-3 text-[13px] font-medium transition-colors hover:bg-muted"
          >
            Hoje
          </Link>
        )}
        <Link href={`?mes=${anterior}`} aria-label="Mês anterior" className={botao} scroll={false}>
          <ChevronLeft className="size-4" />
        </Link>
        <Link href={`?mes=${proximo}`} aria-label="Próximo mês" className={botao} scroll={false}>
          <ChevronRight className="size-4" />
        </Link>
      </div>
    </div>
  );
}

function Esqueleto() {
  return (
    <div className="flex flex-col gap-10" aria-busy aria-label="Carregando">
      <Skeleton className="h-8 w-48 rounded-md" />
      <div className="flex flex-col gap-3">
        <Skeleton className="h-3 w-32 rounded-sm" />
        <Skeleton className="h-12 w-64 rounded-md" />
        <Skeleton className="mt-3 h-1.5 rounded-sm" />
      </div>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Skeleton className="h-80 rounded-lg" />
        <Skeleton className="h-56 rounded-lg" />
      </div>
    </div>
  );
}
