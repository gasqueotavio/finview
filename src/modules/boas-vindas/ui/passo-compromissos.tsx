"use client";

import { useImperativeHandle, useRef, useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { CATALOGO, type ModeloGasto } from "@/modules/compromissos";
import { Valor } from "@/shared/componentes/dinheiro";
import { Campo, Interruptor, Selecao, estiloInput } from "@/shared/componentes/campos";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { cn } from "@/shared/utils";
import { TIPOS_INICIAIS, compromissoInicialSchema } from "../validacoes";
import { descricoesRepetidas, normalizarDescricao } from "../duplicadas";
import type { Existentes } from "../existentes";
import { CampoDia, CampoDinheiro } from "./campos";
import { JaCadastrados, Sugestao, Surge, TituloPasso } from "./comum";
import {
  NOMES_TIPO,
  errosPorCampo,
  novoId,
  numero,
  paraCompromisso,
  type CompromissoRascunho,
  type ControlePasso,
  type TipoInicial,
} from "./rascunho";

// As contas mais comuns do catálogo, como atalhos (as demais ficam em Compromissos, depois).
const ATALHOS = [
  "aluguel",
  "condominio",
  "energia",
  "agua",
  "internet",
  "celular",
  "plano_saude",
  "streaming_video",
  "streaming_musica",
  "mensalidade_escolar",
  "fatura_cartao",
  "parcelamento_cartao",
];
const SUGESTOES = ATALHOS.map((chave) => CATALOGO.find((m) => m.chave === chave)).filter(
  (m): m is ModeloGasto & { tipo: TipoInicial } => Boolean(m) && (TIPOS_INICIAIS as readonly string[]).includes(m!.tipo),
);

type Novo = Omit<CompromissoRascunho, "id">;
const VAZIO: Novo = { descricao: "", valor: "", dia: "10", tipo: "fixo", variavel: false, parcelaAtual: "1", totalParcelas: "" };

/** Contas que se repetem todo mês. Opcional: dá para pular e cadastrar depois em Compromissos. */
export function PassoCompromissos({
  compromissos,
  existentes,
  aoMudar,
  controle,
}: {
  compromissos: CompromissoRascunho[];
  /** Já cadastrados antes (só leitura): não repetem aqui. */
  existentes: Pick<Existentes, "compromissos" | "modelos">;
  aoMudar: (lista: CompromissoRascunho[]) => void;
  controle: React.Ref<ControlePasso>;
}) {
  const [novo, setNovo] = useState<Novo>(VAZIO);
  const [erros, setErros] = useState<Record<string, string>>({});
  const valorRef = useRef<HTMLDivElement>(null);
  const total = compromissos.reduce((s, c) => s + numero(c.valor), 0);
  // Atalho já usado: no rascunho, cadastrado pelo catálogo ou com o mesmo nome.
  const nomes = new Set([...existentes.compromissos, ...compromissos].map((c) => normalizarDescricao(c.descricao)));
  const usados = new Set([...existentes.modelos, ...compromissos.map((c) => c.modelo)].filter(Boolean));
  for (const m of SUGESTOES) if (nomes.has(normalizarDescricao(m.nome))) usados.add(m.chave);

  function sugerir(m: ModeloGasto & { tipo: TipoInicial }) {
    setNovo({ ...VAZIO, dia: novo.dia, modelo: m.chave, descricao: m.nome, tipo: m.tipo, variavel: Boolean(m.variavel) });
    setErros({});
    requestAnimationFrame(() => valorRef.current?.querySelector("input")?.focus());
  }

  function adicionar() {
    const rascunho = { id: novoId(), ...novo };
    const parsed = compromissoInicialSchema.safeParse(paraCompromisso(rascunho));
    if (!parsed.success) {
      setErros(errosPorCampo(parsed.error.issues));
      return false;
    }
    if (descricoesRepetidas([rascunho.descricao], [...existentes.compromissos, ...compromissos].map((c) => c.descricao)).length > 0) {
      setErros({ descricao: "Você já tem uma conta com esse nome. Use outro nome ou deixe como está." });
      return false;
    }
    aoMudar([...compromissos, rascunho]);
    setNovo({ ...VAZIO, dia: novo.dia });
    setErros({});
    return true;
  }

  useImperativeHandle(controle, () => ({
    antesDeAvancar: () => (novo.descricao.trim() === "" && novo.valor === "" ? true : adicionar()),
  }));

  return (
    <div className="flex flex-col gap-7">
      <TituloPasso
        rotulo="Etapa 3 · Contas fixas"
        titulo="Quais contas você paga todo mês?"
        descricao="Toque nas que você tem e informe o valor e o dia do vencimento. Financiamentos, contas anuais e cartões você cadastra depois, com mais detalhes."
      />

      <JaCadastrados
        titulo="Já no FinView"
        itens={existentes.compromissos.map((c) => ({
          descricao: c.descricao,
          detalhe: c.mensal ? "Todo mês" : "Outra frequência",
          valor: <Valor valor={c.valor} estimado={c.variavel} />,
        }))}
      />

      <Surge ordem={3} className="flex flex-wrap gap-2">
        {SUGESTOES.map((m) => (
          <Sugestao key={m.chave} ativa={usados.has(m.chave)} onClick={() => sugerir(m)}>
            {usados.has(m.chave) ? <Check className="size-3.5" aria-hidden /> : <Plus className="size-3.5" aria-hidden />}
            {m.nome}
          </Sugestao>
        ))}
      </Surge>

      <Surge ordem={4}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            adicionar();
          }}
          noValidate
          className="flex flex-col gap-4 rounded-lg border bg-card/60 p-4"
        >
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto]">
            <Campo rotulo="Descrição" htmlFor="conta-descricao" erro={erros.descricao}>
              <Input
                id="conta-descricao"
                value={novo.descricao}
                maxLength={120}
                placeholder="Ex.: Aluguel"
                aria-invalid={Boolean(erros.descricao)}
                // Apagar a descrição desfaz o atalho do catálogo; renomear ("Aluguel do apto") mantém.
                onChange={(e) => setNovo({ ...novo, descricao: e.target.value, modelo: e.target.value ? novo.modelo : undefined })}
                className={estiloInput}
              />
            </Campo>
            <div ref={valorRef}>
              <Campo rotulo={novo.tipo === "parcelamento" ? "Valor da parcela" : "Valor por mês"} htmlFor="conta-valor" erro={erros.valor}>
                <CampoDinheiro
                  id="conta-valor"
                  value={novo.valor}
                  invalido={Boolean(erros.valor)}
                  onValueChange={(valor) => setNovo((n) => ({ ...n, valor }))}
                />
              </Campo>
            </div>
            <Campo rotulo="Vence dia" htmlFor="conta-dia" erro={erros.dia}>
              <CampoDia id="conta-dia" value={novo.dia} invalido={Boolean(erros.dia)} onChange={(dia) => setNovo({ ...novo, dia })} />
            </Campo>
          </div>

          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
            <Campo rotulo="Tipo" htmlFor="conta-tipo">
              <Selecao id="conta-tipo" value={novo.tipo} onChange={(e) => setNovo({ ...novo, tipo: e.target.value as TipoInicial })}>
                {TIPOS_INICIAIS.map((t) => (
                  <option key={t} value={t}>
                    {NOMES_TIPO[t]}
                  </option>
                ))}
              </Selecao>
            </Campo>
            {novo.tipo === "parcelamento" && (
              <>
                <Campo rotulo="Parcela deste mês" htmlFor="conta-parcela" erro={erros.parcelaAtual}>
                  <Input
                    id="conta-parcela"
                    inputMode="numeric"
                    value={novo.parcelaAtual}
                    onChange={(e) => setNovo({ ...novo, parcelaAtual: e.target.value.replace(/\D/g, "").slice(0, 3) })}
                    className={cn(estiloInput, "w-24 animate-in fade-in duration-300")}
                  />
                </Campo>
                <Campo rotulo="De quantas" htmlFor="conta-total" erro={erros.totalParcelas}>
                  <Input
                    id="conta-total"
                    inputMode="numeric"
                    placeholder="12"
                    value={novo.totalParcelas}
                    aria-invalid={Boolean(erros.totalParcelas)}
                    onChange={(e) => setNovo({ ...novo, totalParcelas: e.target.value.replace(/\D/g, "").slice(0, 3) })}
                    className={cn(estiloInput, "w-24 animate-in fade-in duration-300")}
                  />
                </Campo>
              </>
            )}
          </div>

          <Interruptor
            name="conta-variavel"
            checked={novo.variavel}
            onCheckedChange={(variavel) => setNovo({ ...novo, variavel })}
            titulo="O valor muda todo mês"
            descricao="Luz, água, fatura do cartão: o valor fica como estimativa até você confirmar o da conta."
          />
          <Button type="submit" variant="outline" className="h-10 w-fit rounded-md">
            <Plus />
            Adicionar conta
          </Button>
        </form>
      </Surge>

      {compromissos.length > 0 && (
        <div className="flex flex-col gap-2">
          <ul className="flex flex-col gap-2">
            {compromissos.map((c) => (
              <li
                key={c.id}
                className="flex items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3 animate-in fade-in slide-in-from-left-3 duration-300 motion-reduce:animate-none"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium">{c.descricao}</span>
                  <span className="text-xs text-muted-foreground">
                    {NOMES_TIPO[c.tipo]} · vence dia {c.dia}
                    {c.tipo === "parcelamento" && ` · parcela ${c.parcelaAtual || 1} de ${c.totalParcelas}`}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <Valor valor={numero(c.valor)} estimado={c.variavel} className="text-sm font-medium" />
                  <button
                    type="button"
                    aria-label={`Remover ${c.descricao}`}
                    onClick={() => aoMudar(compromissos.filter((x) => x.id !== c.id))}
                    className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <X className="size-4" />
                  </button>
                </span>
              </li>
            ))}
          </ul>
          <p className="flex items-center justify-between px-1 text-sm">
            <span className="text-muted-foreground">Total por mês</span>
            <Valor valor={total} className="font-semibold" />
          </p>
        </div>
      )}
    </div>
  );
}
