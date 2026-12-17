"use client";

import { InputPorcentagem } from "@/shared/componentes/campo-porcentagem";
import { useActionState, useState } from "react";
import { CircleCheck, Scale } from "lucide-react";
import { CampoData } from "@/shared/componentes/campo-data";
import { Campo, Selecao, estiloInput } from "@/shared/componentes/campos";
import { Button } from "@/shared/ui/button";
import { InputValor, valorMascarado } from "@/shared/componentes/campo-valor";
import { compararCotaUnica, dividirEmParcelas } from "../financeiro";
import { useFormatarMoeda } from "@/shared/componentes/moeda";
import { cn } from "@/shared/utils";
import { paraNumero } from "@/shared/valores";
import { replanejarAno, type EstadoForm } from "../acoes";

const estadoInicial: EstadoForm = {};


type Props = {
  compromissoId: string;
  ano: number;
  total: number;
  parcelas: number;
  primeiroVencimento: string;
};

export function FormPlanoAno({ compromissoId, ano, total, parcelas, primeiroVencimento }: Props) {
  const formatarMoeda = useFormatarMoeda();
  const [estado, acao, pendente] = useActionState(replanejarAno, estadoInicial);
  const v = estado.valores;
  const erro = (campo: string) => estado.erros?.[campo]?.[0];

  const [valorCotaUnica, setValorCotaUnica] = useState(() => valorMascarado(v?.valorCotaUnica ?? total));
  const [dataCotaUnica, setDataCotaUnica] = useState(v?.dataCotaUnica ?? primeiroVencimento);
  const [valorParcelado, setValorParcelado] = useState(() => valorMascarado(v?.valorParcelado ?? total));
  const [numParcelas, setNumParcelas] = useState(v?.parcelas ?? String(parcelas > 1 ? parcelas : 3));
  const [dataPrimeira, setDataPrimeira] = useState(v?.dataPrimeiraParcela ?? primeiroVencimento);
  const [rendimento, setRendimento] = useState("10");

  const cota = paraNumero(valorCotaUnica);
  const parcelado = paraNumero(valorParcelado);
  const n = Number(numParcelas);
  const taxa = paraNumero(rendimento);
  const podeComparar = cota > 0 && parcelado > 0 && n >= 2 && taxa >= 0 && dataCotaUnica && dataPrimeira;
  const comparacao = podeComparar
    ? compararCotaUnica({ data: dataCotaUnica, valor: cota }, dividirEmParcelas(parcelado, n, dataPrimeira), taxa)
    : null;
  const desconto = podeComparar && parcelado > cota ? ((parcelado - cota) / parcelado) * 100 : 0;
  const melhor = comparacao?.melhor;

  return (
    <form action={acao} className="flex flex-col gap-4">
      <input type="hidden" name="compromissoId" value={compromissoId} />
      <input type="hidden" name="ano" value={ano} />

      <div className="grid gap-3 md:grid-cols-2">
        <Opcao titulo="Cota única" destaque={melhor === "cota_unica"}>
          <Campo rotulo="Valor com desconto" htmlFor="valorCotaUnica" erro={erro("valorCotaUnica")}>
            <InputValor
              id="valorCotaUnica"
              name="valorCotaUnica"
              value={valorCotaUnica}
              onValueChange={setValorCotaUnica}
              aria-invalid={Boolean(erro("valorCotaUnica"))}
              className={estiloInput}
            />
          </Campo>
          <Campo rotulo="Vencimento" htmlFor="dataCotaUnica" erro={erro("dataCotaUnica")}>
            <CampoData
              id="dataCotaUnica"
              name="dataCotaUnica"
              value={dataCotaUnica}
              onChange={setDataCotaUnica}
              invalido={Boolean(erro("dataCotaUnica"))}
            />
          </Campo>
          {desconto > 0 && (
            <p className="text-[13px] font-medium text-sucesso">{desconto.toFixed(1).replace(".", ",")}% de desconto</p>
          )}
        </Opcao>

        <Opcao titulo="Parcelado" destaque={melhor === "parcelado"}>
          <Campo rotulo="Valor total" htmlFor="valorParcelado" erro={erro("valorParcelado")}>
            <InputValor
              id="valorParcelado"
              name="valorParcelado"
              value={valorParcelado}
              onValueChange={setValorParcelado}
              aria-invalid={Boolean(erro("valorParcelado"))}
              className={estiloInput}
            />
          </Campo>
          <div className="grid grid-cols-[6rem_1fr] gap-3">
            <Campo rotulo="Parcelas" htmlFor="parcelas" erro={erro("parcelas")}>
              <Selecao id="parcelas" name="parcelas" value={numParcelas} onChange={(e) => setNumParcelas(e.target.value)}>
                {Array.from({ length: 11 }, (_, i) => i + 2).map((k) => (
                  <option key={k} value={k}>
                    {k}x
                  </option>
                ))}
              </Selecao>
            </Campo>
            <Campo rotulo="1ª parcela" htmlFor="dataPrimeiraParcela" erro={erro("dataPrimeiraParcela")}>
              <CampoData
                id="dataPrimeiraParcela"
                name="dataPrimeiraParcela"
                value={dataPrimeira}
                onChange={setDataPrimeira}
                invalido={Boolean(erro("dataPrimeiraParcela"))}
              />
            </Campo>
          </div>
          {n >= 2 && parcelado > 0 && (
            <p className="text-[13px] text-muted-foreground">
              {n}x de <span className="dinheiro text-foreground">{formatarMoeda(parcelado / n)}</span>
            </p>
          )}
        </Opcao>
      </div>

      <section className="flex flex-col gap-3 rounded-lg border bg-card p-4 md:p-5">
        <div className="flex items-center gap-2 font-semibold">
          <Scale className="size-4" />
          Qual compensa?
        </div>
        <label className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          Seu dinheiro guardado rende
          <InputPorcentagem
            value={rendimento}
            onValueChange={setRendimento}
            className="dinheiro h-8 w-20 rounded-md text-center"
            aria-label="Rendimento anual em porcentagem"
          />
          ao ano, já sem IR
        </label>
        {comparacao && (
          <p aria-live="polite" className="flex gap-2 border-t pt-3 text-sm">
            <CircleCheck className="mt-0.5 size-4 shrink-0 text-sucesso" />
            <span>
              {melhor === "cota_unica" && (
                <>
                  <strong>Cota única.</strong> Você economiza {formatarMoeda(comparacao.economiaCotaUnica)} em relação a parcelar e
                  deixar o dinheiro rendendo.
                </>
              )}
              {melhor === "parcelado" && (
                <>
                  <strong>Parcelar.</strong> Com o dinheiro rendendo até cada vencimento, você fica{" "}
                  {formatarMoeda(-comparacao.economiaCotaUnica)} à frente.
                </>
              )}
              {melhor === "empate" && (
                <>
                  <strong>Praticamente empate.</strong> Escolha o que for mais confortável para o seu caixa.
                </>
              )}
            </span>
          </p>
        )}
        <p className="text-xs leading-relaxed text-muted-foreground">
          A conta só vale se o dinheiro já estiver guardado e rendendo. Se pagar à vista exigir cheque especial, cartão ou zerar a
          reserva de emergência, parcele sem juros.
        </p>
      </section>

      {estado.mensagem && (
        <p aria-live="polite" className="text-sm text-critico">
          {estado.mensagem}
        </p>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        <Button
          name="escolha"
          value="cota_unica"
          size="lg"
          disabled={pendente}
          variant={melhor === "parcelado" ? "outline" : "default"}
          className="h-11 rounded-md text-sm"
        >
          Vou pagar à vista
        </Button>
        <Button
          name="escolha"
          value="parcelado"
          size="lg"
          disabled={pendente}
          variant={melhor === "parcelado" ? "default" : "outline"}
          className="h-11 rounded-md text-sm"
        >
          Vou parcelar em {numParcelas}x
        </Button>
      </div>
    </form>
  );
}

function Opcao({ titulo, destaque, children }: { titulo: string; destaque: boolean; children: React.ReactNode }) {
  return (
    <fieldset
      className={cn(
        "flex flex-col gap-3 rounded-lg border bg-card p-4 transition-colors md:p-5",
        destaque && "border-foreground/80 ring-1 ring-foreground/80",
      )}
    >
      <legend className="sr-only">{titulo}</legend>
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold" aria-hidden>
          {titulo}
        </span>
        {destaque && (
          <span className="rounded-[4px] bg-primary px-1.5 py-0.5 text-[11px] font-medium text-primary-foreground">Compensa mais</span>
        )}
      </div>
      {children}
    </fieldset>
  );
}
