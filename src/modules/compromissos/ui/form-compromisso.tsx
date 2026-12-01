"use client";

import { InputPorcentagem } from "@/shared/componentes/campo-porcentagem";
import Link from "next/link";
import { useActionState, useState } from "react";
import { CreditCard, Info, Plus } from "lucide-react";
import { AreaTexto, Campo, GrupoFormulario, Interruptor, RodapeFormulario, Selecao, estiloInput } from "@/shared/componentes/campos";
import { CampoValor } from "@/shared/componentes/campo-valor";
import { CampoData } from "@/shared/componentes/campo-data";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { InputValor } from "@/shared/componentes/campo-valor";
import { FREQUENCIAS, TIPOS_COMPROMISSO, type ModeloGasto, type TipoCompromisso } from "../catalogo";
import type { Categoria } from "@/modules/categorias";
import { faturaDaCompra, proximoVencimento, type Cartao } from "@/modules/cartoes";
import { formatarData, hojeEmBrasilia } from "@/shared/formato";
import { criarCompromisso, type EstadoForm } from "../acoes";

const estadoInicial: EstadoForm = {};

type Props = {
  modelo?: ModeloGasto;
  categorias: Categoria[];
  /** Cartões ativos: com algum, aparece "Forma de pagamento". */
  cartoes?: Cartao[];
};

export function FormCompromisso({ modelo, categorias, cartoes = [] }: Props) {
  const [estado, acao, pendente] = useActionState(criarCompromisso, estadoInicial);
  const v = estado.valores;
  const [tipo, setTipo] = useState<TipoCompromisso>((v?.tipo as TipoCompromisso) ?? modelo?.tipo ?? "fixo");
  const temPrazo = TIPOS_COMPROMISSO[tipo].temPrazo;
  const comJuros = Boolean(TIPOS_COMPROMISSO[tipo].comJuros);
  const exigeTaxa = Boolean(TIPOS_COMPROMISSO[tipo].exigeTaxa);
  const anual = tipo === "anual";
  const categoriaPadrao = categorias.find((c) => c.chave === modelo?.categoria)?.id ?? "";
  const erro = (campo: string) => estado.erros?.[campo]?.[0];
  const [cartaoId, setCartaoId] = useState(v?.cartaoId ?? "");
  const [dataInicial, setDataInicial] = useState(v?.dataVencimentoInicial ?? "");
  const cartao = cartoes.find((c) => c.id === cartaoId);
  const fatura = cartao && dataInicial ? faturaDaCompra(dataInicial, cartao) : null;
  const [descricao, setDescricao] = useState(v?.descricao ?? modelo?.nome ?? "");
  // Fatura do cartão: escolher o cartão só preenche nome e vencimento (a fatura não é paga "no cartão").
  const ehFatura = modelo?.chave === "fatura_cartao";
  const [cartaoDaFatura, setCartaoDaFatura] = useState("");
  const escolherCartaoDaFatura = (id: string) => {
    setCartaoDaFatura(id);
    const c = cartoes.find((x) => x.id === id);
    if (!c) return;
    setDescricao(`Fatura do ${c.nome}`);
    setDataInicial(proximoVencimento(hojeEmBrasilia(), c));
  };

  return (
    <form action={acao} className="flex flex-col">
      <input type="hidden" name="modelo" value={modelo?.chave ?? ""} />

      {modelo?.dica && (
        <p className="mb-8 flex gap-3 border-l-2 border-foreground/70 py-0.5 pl-3.5 text-[13px] leading-relaxed text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0 text-foreground" />
          {modelo.dica}
        </p>
      )}

      {ehFatura && (
        <GrupoFormulario titulo="Cartão" descricao="A fatura de qual cartão?">
          {cartoes.length > 0 ? (
            <Campo
              rotulo="Cartão"
              htmlFor="cartaoDaFatura"
              ajuda={
                cartaoDaFatura
                  ? "As compras que você registrar neste cartão já formam a fatura sozinhas, no início. Cadastre aqui só se não for registrar as compras, senão a fatura conta em dobro."
                  : "Escolha para preencher o nome e o vencimento."
              }
            >
              <Selecao id="cartaoDaFatura" value={cartaoDaFatura} onChange={(e) => escolherCartaoDaFatura(e.target.value)}>
                <option value="">Outro cartão (não cadastrado)</option>
                {cartoes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome} · vence dia {c.diaVencimento}
                  </option>
                ))}
              </Selecao>
            </Campo>
          ) : (
            <div className="flex flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-center">
              <CreditCard className="size-5 shrink-0 text-muted-foreground" />
              <p className="flex-1 text-[13px] leading-relaxed text-muted-foreground">
                <span className="font-medium text-foreground">Cadastre seu cartão em vez de estimar.</span> Cada compra registrada
                nele entra na fatura certa, e o total aparece sozinho no início. Prefere só uma estimativa? Preencha abaixo.
              </p>
              <Link
                href="/cartoes/novo"
                className="flex h-9 shrink-0 items-center justify-center gap-2 rounded-md bg-primary px-3.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
              >
                <Plus className="size-4" />
                Cadastrar cartão
              </Link>
            </div>
          )}
        </GrupoFormulario>
      )}

      <GrupoFormulario titulo="Valor" descricao={anual ? "O total do ano, como vem no carnê." : undefined}>
        <CampoValor
          id="valor"
          name="valor"
          rotulo={anual ? "Valor total do ano" : temPrazo ? "Valor de cada parcela" : "Quanto você paga"}
          defaultValue={v?.valor}
          erro={erro("valor")}
          autoFocus={!ehFatura}
        />
        <Interruptor
          name="valorVariavel"
          defaultChecked={v ? v.valorVariavel === "on" : Boolean(modelo?.variavel)}
          titulo={anual ? "Ainda não sei o valor exato" : "O valor muda todo mês"}
          descricao={
            anual
              ? "Use o valor do ano passado. Você confirma quando o carnê chegar."
              : "Use a média. Você confirma o valor real quando a conta chegar."
          }
        />
      </GrupoFormulario>

      <GrupoFormulario titulo="Detalhes">
        <Campo rotulo="Descrição" htmlFor="descricao" erro={erro("descricao")}>
          <Input
            id="descricao"
            name="descricao"
            required
            maxLength={120}
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            placeholder={modelo?.exemplos ? `Ex.: ${modelo.exemplos}` : "Ex.: Aluguel do apartamento"}
            aria-invalid={Boolean(erro("descricao"))}
            className={estiloInput}
          />
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Categoria" htmlFor="categoriaId" erro={erro("categoriaId")}>
            <Selecao id="categoriaId" name="categoriaId" defaultValue={v?.categoriaId ?? categoriaPadrao}>
              <option value="">Sem categoria</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </Selecao>
          </Campo>
          <Campo rotulo="Tipo" htmlFor="tipo" erro={erro("tipo")}>
            <Selecao id="tipo" name="tipo" value={tipo} onChange={(e) => setTipo(e.target.value as TipoCompromisso)}>
              {Object.entries(TIPOS_COMPROMISSO).map(([chave, t]) => (
                <option key={chave} value={chave}>
                  {t.nome}
                </option>
              ))}
            </Selecao>
          </Campo>
        </div>
      </GrupoFormulario>

      <GrupoFormulario
        titulo="Cobrança"
        descricao={temPrazo ? "Já pagou algumas? Informe em qual parcela está. Não sabe o total? Informe só o saldo devedor." : undefined}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {anual ? (
            <Campo rotulo="Como vai pagar este ano" htmlFor="parcelasPorAno" erro={erro("parcelasPorAno")}>
              <input type="hidden" name="frequencia" value="anual" />
              <Selecao id="parcelasPorAno" name="parcelasPorAno" defaultValue={v?.parcelasPorAno ?? "1"}>
                <option value="1">Cota única</option>
                {Array.from({ length: 11 }, (_, i) => i + 2).map((n) => (
                  <option key={n} value={n}>
                    Parcelado em {n}x
                  </option>
                ))}
              </Selecao>
            </Campo>
          ) : (
            <Campo rotulo="Repete a cada" htmlFor="frequencia" erro={erro("frequencia")}>
              <Selecao id="frequencia" name="frequencia" defaultValue={v?.frequencia ?? modelo?.frequencia ?? "mensal"}>
                {Object.entries(FREQUENCIAS).map(([chave, nome]) => (
                  <option key={chave} value={chave}>
                    {nome}
                  </option>
                ))}
              </Selecao>
            </Campo>
          )}

          {/* Conta anual ainda não vai para o cartão (o ciclo anual tem datas próprias). */}
          {cartoes.length > 0 && !anual && !ehFatura && (
            <Campo rotulo="Forma de pagamento" htmlFor="cartaoId" erro={erro("cartaoId")}>
              <Selecao id="cartaoId" name="cartaoId" value={cartaoId} onChange={(e) => setCartaoId(e.target.value)}>
                <option value="">Débito, Pix, boleto ou dinheiro</option>
                {cartoes.map((c) => (
                  <option key={c.id} value={c.id}>
                    Cartão {c.nome}
                  </option>
                ))}
              </Selecao>
            </Campo>
          )}

          <Campo
            rotulo={
              cartao
                ? temPrazo || anual
                  ? "Quando a próxima parcela entra no cartão"
                  : "Quando a próxima cobrança entra no cartão"
                : anual
                  ? "1º vencimento"
                  : temPrazo
                    ? "Vencimento da próxima parcela"
                    : "Próximo vencimento"
            }
            htmlFor="dataVencimentoInicial"
            erro={erro("dataVencimentoInicial")}
            ajuda={
              fatura
                ? `Cai na fatura que vence em ${formatarData(fatura.vencimento)}; as seguintes, uma por fatura.`
                : cartao
                  ? "Numa compra parcelada nova, é a data da compra."
                  : undefined
            }
          >
            <CampoData
              id="dataVencimentoInicial"
              name="dataVencimentoInicial"
              value={dataInicial}
              onChange={setDataInicial}
              invalido={Boolean(erro("dataVencimentoInicial"))}
            />
          </Campo>

          {temPrazo && (
            <>
              <Campo rotulo="Total de parcelas" htmlFor="totalParcelas" erro={erro("totalParcelas")} ajuda="Opcional se informar o saldo devedor.">
                <Input
                  id="totalParcelas"
                  name="totalParcelas"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={600}
                  required
                  defaultValue={v?.totalParcelas ?? ""}
                  aria-invalid={Boolean(erro("totalParcelas"))}
                  className={estiloInput}
                />
              </Campo>
              <Campo
                rotulo="A próxima é a parcela nº"
                htmlFor="primeiraParcela"
                erro={erro("primeiraParcela")}
                ajuda="Ex.: 25 num financiamento de 60."
              >
                <Input
                  id="primeiraParcela"
                  name="primeiraParcela"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={600}
                  defaultValue={v?.primeiraParcela ?? "1"}
                  aria-invalid={Boolean(erro("primeiraParcela"))}
                  className={estiloInput}
                />
              </Campo>
              <Campo
                rotulo="Saldo devedor hoje (opcional)"
                htmlFor="saldoDevedor"
                erro={erro("saldoDevedor")}
                ajuda="O valor que o banco ou a administradora mostra hoje. As parcelas pagas a partir de amanhã são descontadas dele."
                className={comJuros ? undefined : "sm:col-span-2"}
              >
                <InputValor
                  id="saldoDevedor"
                  name="saldoDevedor"
                  placeholder="Ex.: 47.000,00"
                  defaultValue={v?.saldoDevedor ?? ""}
                  aria-invalid={Boolean(erro("saldoDevedor"))}
                  className={estiloInput}
                />
              </Campo>
              {comJuros && (
                <Campo
                  rotulo={exigeTaxa ? "Juros ao mês, em %" : "Juros ao mês, em % (opcional)"}
                  htmlFor="taxaJuros"
                  erro={erro("taxaJuros")}
                  ajuda={
                    exigeTaxa
                      ? "Está no contrato ou no app do banco (ex.: 1,49). Sem juros? Digite 0."
                      : "Parcelado com juros? Informe a taxa do contrato (ex.: 1,99). Sem juros, deixe em branco."
                  }
                >
                  <InputPorcentagem
                    id="taxaJuros"
                    name="taxaJuros"
                    placeholder="Ex.: 1,49"
                    required={exigeTaxa}
                    defaultValue={v?.taxaJuros ?? ""}
                    aria-invalid={Boolean(erro("taxaJuros"))}
                    className={estiloInput}
                  />
                </Campo>
              )}
            </>
          )}
        </div>
      </GrupoFormulario>

      <GrupoFormulario titulo="Observação" descricao="Opcional. Fica cifrada.">
        <AreaTexto
          id="observacao"
          name="observacao"
          aria-label="Observação"
          rows={2}
          maxLength={500}
          defaultValue={v?.observacao ?? ""}
          aria-invalid={Boolean(erro("observacao"))}
        />
        {erro("observacao") && <p className="text-xs text-critico">{erro("observacao")}</p>}
      </GrupoFormulario>

      {estado.mensagem && (
        <p aria-live="polite" className="text-sm text-critico">
          {estado.mensagem}
        </p>
      )}

      <RodapeFormulario>
        <Button size="lg" disabled={pendente} className="h-11 w-full rounded-md px-5 text-sm md:h-10 md:w-auto">
          {pendente ? "Salvando…" : "Salvar compromisso"}
        </Button>
      </RodapeFormulario>
    </form>
  );
}
