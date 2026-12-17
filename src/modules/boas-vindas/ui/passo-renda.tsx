"use client";

import { useImperativeHandle, useRef, useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { Valor } from "@/shared/componentes/dinheiro";
import { Campo, Interruptor, estiloInput } from "@/shared/componentes/campos";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { rendaInicialSchema } from "../validacoes";
import { descricoesRepetidas, normalizarDescricao } from "../duplicadas";
import type { RendaExistente } from "../existentes";
import { CampoDia, CampoDinheiro } from "./campos";
import { JaCadastrados, Sugestao, Surge, TituloPasso } from "./comum";
import { errosPorCampo, novoId, numero, paraRenda, type ControlePasso, type RendaRascunho } from "./rascunho";

const SUGESTOES = ["Salário", "Pró-labore", "Aposentadoria", "Freela fixo", "Aluguel recebido", "Pensão"];

const VAZIA = { descricao: "", valor: "", dia: "5", variavel: false };

/** Rendas que se repetem todo mês. Opcional: dá para pular e cadastrar depois em Renda. */
export function PassoRenda({
  rendas,
  existentes,
  aoMudar,
  controle,
}: {
  rendas: RendaRascunho[];
  /** Já cadastradas antes (só leitura): não repetem aqui. */
  existentes: RendaExistente[];
  aoMudar: (rendas: RendaRascunho[]) => void;
  controle: React.Ref<ControlePasso>;
}) {
  const [nova, setNova] = useState(VAZIA);
  const [erros, setErros] = useState<Record<string, string>>({});
  const valorRef = useRef<HTMLDivElement>(null);
  const total = rendas.reduce((s, r) => s + numero(r.valor), 0);
  const jaTem = new Set([...existentes, ...rendas].map((r) => normalizarDescricao(r.descricao)));

  function sugerir(descricao: string) {
    setNova((n) => ({ ...n, descricao }));
    setErros({});
    // Com a descrição pronta, o próximo campo é o valor.
    requestAnimationFrame(() => valorRef.current?.querySelector("input")?.focus());
  }

  function adicionar() {
    const rascunho = { id: novoId(), ...nova };
    const parsed = rendaInicialSchema.safeParse(paraRenda(rascunho));
    if (!parsed.success) {
      setErros(errosPorCampo(parsed.error.issues));
      return false;
    }
    if (descricoesRepetidas([rascunho.descricao], [...existentes, ...rendas].map((r) => r.descricao)).length > 0) {
      setErros({ descricao: "Você já tem uma renda com esse nome. Use outro nome ou deixe como está." });
      return false;
    }
    aoMudar([...rendas, rascunho]);
    setNova(VAZIA);
    setErros({});
    return true;
  }

  useImperativeHandle(controle, () => ({
    // Começou a preencher e não adicionou: adiciona agora (ou mostra o que falta).
    antesDeAvancar: () => (nova.descricao.trim() === "" && nova.valor === "" ? true : adicionar()),
  }));

  return (
    <div className="flex flex-col gap-7">
      <TituloPasso
        rotulo="Etapa 2 · Renda"
        titulo="Quanto entra por mês?"
        descricao="Salário, pró-labore, aposentadoria… tudo o que cai todo mês. Com isso o FinView mostra quanto sobra depois das contas."
      />

      <JaCadastrados
        titulo="Já no FinView"
        itens={existentes.map((r) => ({
          descricao: r.descricao,
          detalhe: `Todo dia ${r.dia}${r.variavel ? " · valor estimado" : ""}`,
          valor: <Valor valor={r.valor} estimado={r.variavel} />,
        }))}
      />

      <Surge ordem={3} className="flex flex-wrap gap-2">
        {SUGESTOES.map((s) => (
          <Sugestao key={s} ativa={jaTem.has(normalizarDescricao(s))} onClick={() => sugerir(s)}>
            {jaTem.has(normalizarDescricao(s)) ? <Check className="size-3.5" aria-hidden /> : <Plus className="size-3.5" aria-hidden />}
            {s}
          </Sugestao>
        ))}
      </Surge>

      <Surge ordem={4}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            adicionar();
          }}
          noValidate className="flex flex-col gap-4 rounded-lg border bg-card/60 p-4">
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto]">
            <Campo rotulo="Descrição" htmlFor="renda-descricao" erro={erros.descricao}>
              <Input
                id="renda-descricao"
                value={nova.descricao}
                maxLength={120}
                placeholder="Ex.: Salário"
                aria-invalid={Boolean(erros.descricao)}
                onChange={(e) => setNova({ ...nova, descricao: e.target.value })}
                className={estiloInput}
              />
            </Campo>
            <div ref={valorRef}>
              <Campo rotulo="Valor por mês" htmlFor="renda-valor" erro={erros.valor}>
                <CampoDinheiro
                  id="renda-valor"
                  value={nova.valor}
                  invalido={Boolean(erros.valor)}
                  onValueChange={(valor) => setNova((n) => ({ ...n, valor }))}
                />
              </Campo>
            </div>
            <Campo rotulo="Dia" htmlFor="renda-dia" erro={erros.dia}>
              <CampoDia id="renda-dia" value={nova.dia} invalido={Boolean(erros.dia)} onChange={(dia) => setNova({ ...nova, dia })} />
            </Campo>
          </div>
          <Interruptor
            name="renda-variavel"
            checked={nova.variavel}
            onCheckedChange={(variavel) => setNova({ ...nova, variavel })}
            titulo="O valor muda de um mês para outro"
            descricao="Comissão, hora extra: o valor fica como estimativa até você confirmar quanto entrou."
          />
          <Button type="submit" variant="outline" className="h-10 w-fit rounded-md">
            <Plus />
            Adicionar renda
          </Button>
        </form>
      </Surge>

      {rendas.length > 0 && (
        <div className="flex flex-col gap-2">
          <ul className="flex flex-col gap-2">
            {rendas.map((r) => (
              <li
                key={r.id}
                className="flex items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3 animate-in fade-in slide-in-from-left-3 duration-300 motion-reduce:animate-none"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium">{r.descricao}</span>
                  <span className="text-xs text-muted-foreground">
                    Todo dia {r.dia}
                    {r.variavel && " · valor estimado"}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <Valor valor={numero(r.valor)} estimado={r.variavel} className="text-sm font-medium" />
                  <button
                    type="button"
                    aria-label={`Remover ${r.descricao}`}
                    onClick={() => aoMudar(rendas.filter((x) => x.id !== r.id))}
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
