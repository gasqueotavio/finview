"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Selecao } from "@/shared/componentes/campos";
import { formatarMoeda } from "@/shared/formato";
import { MOEDAS_PRINCIPAIS, listarMoedas } from "@/shared/moeda";
import { salvarMoeda } from "../acoes";

const PRINCIPAIS: readonly string[] = MOEDAS_PRINCIPAIS.map((m) => m.codigo);

/** Moeda em que os valores aparecem. Salva ao escolher; os valores não são convertidos. */
export function TrocarMoeda({ moeda }: { moeda: string }) {
  const [atual, setAtual] = useState(moeda);
  const [salvando, iniciar] = useTransition();
  const outras = useMemo(() => listarMoedas().filter((m) => !PRINCIPAIS.includes(m.codigo)), []);

  function escolher(nova: string) {
    const anterior = atual;
    setAtual(nova);
    iniciar(async () => {
      const r = await salvarMoeda(nova);
      if (r.ok) toast.success("Moeda atualizada");
      else {
        setAtual(anterior);
        toast.error(r.mensagem ?? "Não foi possível salvar a moeda.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <Selecao aria-label="Moeda" value={atual} disabled={salvando} onChange={(e) => escolher(e.target.value)} className="max-w-sm">
        <optgroup label="Principais">
          {MOEDAS_PRINCIPAIS.map((m) => (
            <option key={m.codigo} value={m.codigo}>
              {m.nome} ({m.codigo})
            </option>
          ))}
        </optgroup>
        <optgroup label="Outras">
          {outras.map((m) => (
            <option key={m.codigo} value={m.codigo}>
              {m.nome} ({m.codigo})
            </option>
          ))}
        </optgroup>
      </Selecao>
      <p className="text-xs text-muted-foreground">
        Assim: <span className="dinheiro text-foreground">{formatarMoeda(1234.56, atual)}</span>. Só muda a forma de mostrar; os
        valores cadastrados não são convertidos.
      </p>
    </div>
  );
}
