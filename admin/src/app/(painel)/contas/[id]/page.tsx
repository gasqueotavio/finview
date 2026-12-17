import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { consultar } from "@/lib/consultar";
import { formasDeLogin, situacao } from "@/lib/contas";
import { EVENTOS_DE_ALERTA, NOMES_EVENTO, formatarDataHora, haQuanto } from "@/lib/formato";
import type { Conta, Evento } from "@/lib/tipos";
import { Aviso, Secao, Selo, Tabela } from "@/lib/ui";
import { Acao } from "./acao";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const FEITOS: Record<string, string> = {
  desligar_duas_etapas: "Verificação em duas etapas desligada.",
  encerrar_sessoes: "Sessões encerradas.",
  bloquear: "Conta bloqueada e sessões encerradas.",
  desbloquear: "Conta desbloqueada.",
};

export default async function DetalheConta({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ feito?: string }>;
}) {
  const [{ id }, { feito }] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();
  const [contas, eventos] = await Promise.all([
    consultar<Conta[]>("admin_usuarios", { p_busca: id, p_limite: 1 }),
    consultar<Evento[]>("admin_eventos", { p_user: id, p_limite: 50 }),
  ]);
  const conta = contas.find((c) => c.id === id);
  if (!conta) notFound();

  const ficha: [string, React.ReactNode][] = [
    ["Id", <code key="id" className="dinheiro text-xs">{conta.id}</code>],
    ["Criada", formatarDataHora(conta.criado_em)],
    ["Último acesso", `${formatarDataHora(conta.ultimo_acesso)} (${haQuanto(conta.ultimo_acesso)})`],
    ["E-mail confirmado", conta.email_confirmado ? "sim" : "não"],
    ["Formas de login", formasDeLogin(conta)],
    ["Duas etapas", conta.duas_etapas ? <Selo key="2e" tipo="sucesso">ativa</Selo> : "desligada"],
    ["Sessões abertas", conta.sessoes_ativas],
    ["Leituras com IA (30 dias)", conta.leituras_ia_30_dias],
    ["Boas-vindas", conta.boas_vindas_feitas ? "concluídas" : "não concluídas"],
    ["Situação", situacao(conta)],
  ];

  return (
    <>
      <div className="mb-6 flex flex-col gap-4">
        <Link href="/contas" className="inline-flex w-fit items-center gap-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground">
          <ArrowLeft className="size-3.5" />
          Contas
        </Link>
        <h1 className="flex flex-wrap items-center gap-2 text-2xl leading-tight font-semibold tracking-[-0.02em] break-all">
          {conta.email ?? conta.id}
          {conta.administrador && <Selo>admin</Selo>}
        </h1>
        {feito && FEITOS[feito] && <Aviso tipo="sucesso">{FEITOS[feito]} A ação está na auditoria.</Aviso>}
      </div>

      <Secao titulo="Conta">
        <dl className="divide-y rounded-lg border bg-card text-[13px]">
          {ficha.map(([nome, valor]) => (
            <div key={nome} className="grid grid-cols-[minmax(0,180px)_1fr] gap-4 px-4 py-2.5">
              <dt className="text-muted-foreground">{nome}</dt>
              <dd>{valor}</dd>
            </div>
          ))}
        </dl>
      </Secao>

      <Secao titulo="Ações">
        {conta.administrador ? (
          <Aviso>Conta de administrador: as ações não valem para ela. Tire-a de public.administradores antes.</Aviso>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {conta.duas_etapas && (
              <Acao
                id={conta.id}
                acao="desligar_duas_etapas"
                titulo="Desligar a verificação em duas etapas"
                explicacao="Para quem perdeu o celular e o código de recuperação. Só depois de confirmar quem é a pessoa por outro meio."
                botao="Desligar duas etapas"
              />
            )}
            {conta.sessoes_ativas > 0 && (
              <Acao
                id={conta.id}
                acao="encerrar_sessoes"
                titulo="Encerrar as sessões"
                explicacao="Desconecta todos os aparelhos. O acesso já aberto pode durar até 1 hora, até o token vencer."
                botao="Encerrar sessões"
              />
            )}
            {conta.bloqueado_ate ? (
              <Acao id={conta.id} acao="desbloquear" titulo="Desbloquear" explicacao="A pessoa volta a poder entrar." botao="Desbloquear" />
            ) : (
              <Acao
                id={conta.id}
                acao="bloquear"
                titulo="Bloquear"
                explicacao="Impede novos logins e encerra as sessões. Os dados continuam guardados."
                botao="Bloquear conta"
              />
            )}
            <Acao
              id={conta.id}
              acao="excluir_conta"
              titulo="Excluir a conta a pedido"
              explicacao="Apaga a conta e todos os dados dela, sem volta, como “Excluir conta” no app. Use só com o pedido da própria pessoa."
              botao="Excluir conta e dados"
              email={conta.email ?? conta.id}
              perigosa
            />
          </div>
        )}
      </Secao>

      <Secao titulo="Eventos de segurança" detalhe="últimos 50">
        <Tabela colunas={["Quando", "Evento"]} vazia={eventos.length === 0 && "Nenhum evento registrado."}>
          {eventos.map((e) => (
            <tr key={e.id} className={EVENTOS_DE_ALERTA.has(e.tipo) ? "alerta" : undefined}>
              <td className="dinheiro whitespace-nowrap">{formatarDataHora(e.quando)}</td>
              <td>{NOMES_EVENTO[e.tipo] ?? e.tipo}</td>
            </tr>
          ))}
        </Tabela>
      </Secao>
    </>
  );
}
