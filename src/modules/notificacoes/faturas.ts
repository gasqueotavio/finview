// Gastos no cartão não são avisados um a um: a fatura é que vence. Junta os itens do mesmo
// cartão e vencimento num aviso (e num evento de agenda) "Fatura <cartão>" com o total.
import type { EventoConta } from "./agenda";
import type { ContaAvisada } from "./mensagem";

export type DoCartao = { cartao?: { id: string; nome: string } | null };

const arredondar = (n: number) => Math.round(n * 100) / 100;

/** Lembretes: um por fatura (cartão + vencimento + tipo de aviso). */
export function juntarAvisosPorFatura(avisos: (ContaAvisada & DoCartao)[]): ContaAvisada[] {
  const soltos: ContaAvisada[] = [];
  const faturas = new Map<string, ContaAvisada>();
  for (const { cartao, ...aviso } of avisos) {
    if (!cartao) {
      soltos.push(aviso);
      continue;
    }
    const chave = `${cartao.id}:${aviso.vencimento}:${aviso.tipo}`;
    const atual = faturas.get(chave);
    faturas.set(
      chave,
      atual
        ? { ...atual, valor: arredondar(atual.valor + aviso.valor), estimado: atual.estimado || aviso.estimado }
        : { ...aviso, descricao: `Fatura ${cartao.nome}` },
    );
  }
  return [...soltos, ...faturas.values()];
}

/**
 * Agenda: um evento por fatura. O id é estável (cartão + vencimento): o app de agenda atualiza
 * em vez de duplicar. Fatura toda paga mostra o total pago; com algo em aberto (ex.: compra
 * lançada depois de pagar), mostra só o que falta pagar.
 */
export function juntarEventosPorFatura(eventos: (EventoConta & DoCartao)[]): EventoConta[] {
  const soltos: EventoConta[] = [];
  const faturas = new Map<string, { evento: EventoConta; pago: number; aPagar: number }>();
  for (const { cartao, ...evento } of eventos) {
    if (!cartao) {
      soltos.push(evento);
      continue;
    }
    const chave = `${cartao.id}:${evento.vencimento}`;
    const atual = faturas.get(chave) ?? {
      evento: { ...evento, id: `fatura-${chave}`, descricao: `Fatura ${cartao.nome}`, paga: true, estimado: false },
      pago: 0,
      aPagar: 0,
    };
    faturas.set(chave, {
      evento: {
        ...atual.evento,
        // Paga só quando todos os itens estão pagos.
        paga: atual.evento.paga && evento.paga,
        estimado: atual.evento.estimado || (!evento.paga && evento.estimado),
      },
      pago: evento.paga ? atual.pago + evento.valor : atual.pago,
      aPagar: evento.paga ? atual.aPagar : atual.aPagar + evento.valor,
    });
  }
  const juntadas = [...faturas.values()].map(({ evento, pago, aPagar }) => ({
    ...evento,
    valor: arredondar(evento.paga ? pago : aPagar),
  }));
  return [...soltos, ...juntadas].sort((a, b) => a.vencimento.localeCompare(b.vencimento));
}
