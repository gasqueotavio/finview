"use client";

import { useState } from "react";
import { ArrowUpRight, ChevronDown, FileText, ShieldCheck } from "lucide-react";
import { VERSAO_POLITICA, VERSAO_TERMOS } from "@/modules/conta";
import { formatarData } from "@/shared/formato";
import { cn } from "@/shared/utils";
import { Surge, TituloPasso } from "./comum";

// Resumo fiel do que os documentos dizem (src/app/(legal)). Ao mudar um deles, revise aqui.
const DOCUMENTOS = [
  {
    href: "/termos",
    icone: FileText,
    titulo: "Termos de Uso",
    versao: VERSAO_TERMOS,
    pontos: [
      "O FinView organiza contas e mostra o que vence; não é banco, não movimenta dinheiro nem paga contas por você.",
      "Cálculos e sugestões são estimativas informativas, não consultoria financeira.",
      "A conta é pessoal, para maiores de 18 anos, e você responde pela exatidão do que cadastra.",
    ],
  },
  {
    href: "/privacidade",
    icone: ShieldCheck,
    titulo: "Política de Privacidade (LGPD)",
    versao: VERSAO_POLITICA,
    pontos: [
      "Usamos o e-mail e os dados financeiros que você informa para prestar o serviço, mandar os lembretes que você ativar e proteger a conta.",
      "Não usamos seus dados para publicidade, não vendemos nem alugamos dados e não fazemos perfis de consumo.",
      "Descrições, nomes e arquivos são cifrados (AES-256-GCM) com uma chave só sua antes de ir ao banco.",
      "Fornecedores (hospedagem, banco de dados, e-mail e, se você usar, Google e notificações) tratam os dados só para prestar o serviço.",
      "Você pode baixar todos os seus dados ou excluir a conta a qualquer momento, em Minha conta.",
    ],
  },
];

/** Releitura dos Termos e da Política. O aceite é obrigatório para concluir. */
export function PassoTermos({ aceite, aoMudar }: { aceite: boolean; aoMudar: (aceite: boolean) => void }) {
  const [aberto, setAberto] = useState<string | null>(DOCUMENTOS[0].href);

  return (
    <div className="flex flex-col gap-7">
      <TituloPasso
        rotulo="Etapa 5 · Termos e privacidade"
        titulo="Antes de começar, releia o combinado."
        descricao="Você aceitou ao criar a conta; aqui está o resumo do que isso significa. O texto completo abre em outra aba."
      />

      <div className="flex flex-col gap-3">
        {DOCUMENTOS.map(({ href, icone: Icone, titulo, versao, pontos }, i) => {
          const expandido = aberto === href;
          return (
            <Surge key={href} ordem={3 + i} className="overflow-hidden rounded-lg border bg-card">
              <button
                type="button"
                aria-expanded={expandido}
                onClick={() => setAberto(expandido ? null : href)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
              >
                <span className="flex items-center gap-3">
                  <Icone className="size-[18px] text-muted-foreground" aria-hidden />
                  <span className="flex flex-col">
                    <span className="text-sm font-semibold">{titulo}</span>
                    <span className="text-xs text-muted-foreground">Vigente desde {formatarData(versao)}</span>
                  </span>
                </span>
                <ChevronDown className={cn("size-4 text-muted-foreground transition-transform duration-300", expandido && "rotate-180")} />
              </button>
              {/* Abre e fecha suave (grid 0fr → 1fr anima a altura sem medir). */}
              <div
                className={cn(
                  "grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none",
                  expandido ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                )}
              >
                <div className="overflow-hidden">
                  <div className="flex flex-col gap-3 border-t px-4 py-3.5">
                    <ul className="flex flex-col gap-2 text-[13px] leading-relaxed text-muted-foreground">
                      {pontos.map((p) => (
                        <li key={p} className="flex gap-2">
                          <span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-foreground/50" />
                          {p}
                        </li>
                      ))}
                    </ul>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener"
                      tabIndex={expandido ? 0 : -1}
                      className="inline-flex w-fit items-center gap-1 text-[13px] font-medium underline-offset-4 hover:underline"
                    >
                      Ler o texto completo
                      <ArrowUpRight className="size-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            </Surge>
          );
        })}
      </div>

      <Surge ordem={6}>
        <label
          className={cn(
            "flex cursor-pointer items-start gap-3 rounded-lg border bg-card p-4 text-sm leading-relaxed transition-colors",
            aceite ? "border-foreground/50" : "hover:border-foreground/30",
          )}
        >
          <input
            type="checkbox"
            checked={aceite}
            onChange={(e) => aoMudar(e.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-foreground"
          />
          <span>
            Li e concordo com os <strong className="font-semibold">Termos de Uso</strong> e com a{" "}
            <strong className="font-semibold">Política de Privacidade</strong>, inclusive com o tratamento dos meus dados
            financeiros conforme a LGPD.
          </span>
        </label>
      </Surge>
    </div>
  );
}
