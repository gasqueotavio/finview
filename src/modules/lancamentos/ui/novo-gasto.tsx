"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Repeat } from "lucide-react";
import type { Categoria } from "@/modules/categorias";
import type { Cartao } from "@/modules/cartoes";
import { FormAvulso } from "./form-avulso";
import { LeitorBoleto } from "@/modules/leitura-ia/ui/leitor-boleto";
import type { SugestaoIA } from "@/modules/leitura-ia";

const CONFIANCA: Record<SugestaoIA["confianca"], string> = {
  alta: "A leitura saiu nítida.",
  media: "Algum campo estava difícil de ler: confira com atenção.",
  baixa: "A leitura teve pouca confiança: confira cada campo.",
};

/** Novo gasto com a opção de pré-preencher lendo um boleto com IA. */
export function NovoGasto({
  categorias,
  cartoes,
  hoje,
  iaDisponivel,
  consentiuIA,
}: {
  categorias: Categoria[];
  cartoes: Cartao[];
  hoje: string;
  iaDisponivel: boolean;
  consentiuIA: boolean;
}) {
  const [sugestao, setSugestao] = useState<SugestaoIA | null>(null);
  const [arquivoIA, setArquivoIA] = useState<File | null>(null);
  // Cada leitura remonta o formulário com os valores novos.
  const [versao, setVersao] = useState(0);

  return (
    <div className="flex flex-col gap-8">
      {iaDisponivel && (
        <div className="flex flex-col gap-3">
          <LeitorBoleto
            consentiu={consentiuIA}
            aoLer={(s, arquivo) => {
              setSugestao(s);
              setArquivoIA(arquivo);
              setVersao((v) => v + 1);
            }}
          />
          {sugestao && (
            <div role="status" className="flex flex-col gap-1.5 border-l-2 border-alerta py-0.5 pl-3 text-[13px]">
              <p>
                <strong className="font-semibold">Campos marcados com IA vieram do documento.</strong> {CONFIANCA[sugestao.confianca]}{" "}
                Nada é salvo antes de você confirmar.
              </p>
              {sugestao.pareceRecorrente && (
                <Link
                  href="/compromissos/novo"
                  className="inline-flex w-fit items-center gap-1.5 font-medium underline-offset-4 hover:underline"
                >
                  <Repeat className="size-3.5" />
                  Essa conta parece se repetir todo mês. Cadastrar como compromisso recorrente
                  <ArrowRight className="size-3.5" />
                </Link>
              )}
            </div>
          )}
        </div>
      )}
      <FormAvulso key={versao} categorias={categorias} cartoes={cartoes} hoje={hoje} sugestao={sugestao} arquivoIA={arquivoIA} />
    </div>
  );
}
