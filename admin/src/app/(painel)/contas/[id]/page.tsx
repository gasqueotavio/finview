import Link from "next/link";
import { notFound } from "next/navigation";
import { consultar } from "@/lib/consultar";
import { EVENTOS_DE_ALERTA, NOMES_EVENTO, formatarDataHora, haQuanto } from "@/lib/formato";
import type { Conta, Evento } from "@/lib/tipos";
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

  return (
    <section>
      <p>
        <Link href="/contas">← Contas</Link>
      </p>
      <h1>{conta.email ?? conta.id}</h1>
      {feito && FEITOS[feito] && (
        <p className="sucesso" role="status">
          {FEITOS[feito]} A ação está na auditoria.
        </p>
      )}

      <dl className="ficha">
        <dt>Id</dt>
        <dd><code>{conta.id}</code></dd>
        <dt>Criada</dt>
        <dd>{formatarDataHora(conta.criado_em)}</dd>
        <dt>Último acesso</dt>
        <dd>{formatarDataHora(conta.ultimo_acesso)} ({haQuanto(conta.ultimo_acesso)})</dd>
        <dt>E-mail confirmado</dt>
        <dd>{conta.email_confirmado ? "sim" : "não"}</dd>
        <dt>Formas de login</dt>
        <dd>{conta.provedores.map((p) => (p === "email" ? "senha" : p)).join(", ") || "—"}</dd>
        <dt>Duas etapas</dt>
        <dd>{conta.duas_etapas ? "ativa" : "desligada"}</dd>
        <dt>Sessões abertas</dt>
        <dd>{conta.sessoes_ativas}</dd>
        <dt>Leituras com IA (30 dias)</dt>
        <dd>{conta.leituras_ia_30_dias}</dd>
        <dt>Boas-vindas</dt>
        <dd>{conta.boas_vindas_feitas ? "concluídas" : "não concluídas"}</dd>
        <dt>Situação</dt>
        <dd>{conta.bloqueado_ate ? <span className="selo alerta">bloqueada</span> : "liberada"}</dd>
      </dl>

      <h2>Ações</h2>
      {conta.administrador ? (
        <p className="apoio">Conta de administrador: as ações não valem para ela. Tire-a de public.administradores antes.</p>
      ) : (
        <div className="acoes">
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

      <h2>Eventos de segurança</h2>
      <div className="tabela">
        <table>
          <thead>
            <tr>
              <th>Quando</th>
              <th>Evento</th>
            </tr>
          </thead>
          <tbody>
            {eventos.map((e) => (
              <tr key={e.id} className={EVENTOS_DE_ALERTA.has(e.tipo) ? "alerta" : undefined}>
                <td>{formatarDataHora(e.quando)}</td>
                <td>{NOMES_EVENTO[e.tipo] ?? e.tipo}</td>
              </tr>
            ))}
            {eventos.length === 0 && (
              <tr>
                <td colSpan={2}>Nenhum evento registrado.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
