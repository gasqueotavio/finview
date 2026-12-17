"use client";

import { useState } from "react";
import { BellOff, BellRing, CircleCheck, Smartphone } from "lucide-react";
import { useAparelho } from "@/modules/notificacoes/ui/aparelho";
import { Button } from "@/shared/ui/button";
import { cn } from "@/shared/utils";
import { Surge, TituloPasso } from "./comum";
import type { Notificacoes } from "./rascunho";

const AVISOS = [
  { quando: "3 dias antes", texto: "Dá tempo de separar o dinheiro." },
  { quando: "Na véspera", texto: "Para não esquecer amanhã." },
  { quando: "No dia", texto: "Hoje vence: pague e marque como paga." },
];

/**
 * Permissão do navegador para os lembretes. Ativar inscreve este aparelho na hora (é a
 * permissão do sistema, não um dado do resumo); quando avisar se ajusta em Minha conta.
 */
export function PassoNotificacoes({ escolha, aoEscolher }: { escolha: Notificacoes; aoEscolher: (n: Notificacoes) => void }) {
  const { estado, ocupado, ativar } = useAparelho();
  const [erro, setErro] = useState<string | null>(null);
  // Já inscrito antes (outra visita) também conta como ativado.
  const ativadas = escolha === "ativadas" || (estado.tipo === "pronto" && estado.endpoint !== null);

  function permitir() {
    setErro(null);
    ativar((r) => {
      if (r.ok) aoEscolher("ativadas");
      else setErro(r.mensagem);
    });
  }

  return (
    <div className="flex flex-col gap-7">
      <TituloPasso
        rotulo="Etapa 4 · Avisos"
        titulo="Quer um aviso antes de cada conta vencer?"
        descricao="Uma notificação por dia, de manhã, juntando todas as contas. Nada de enxurrada."
      />

      <Surge ordem={3} className="relative overflow-hidden rounded-xl border bg-card p-5">
        {/* Sino que balança uma vez ao entrar e de novo ao ativar. */}
        <div className="flex items-start gap-4">
          <span
            key={ativadas ? "ativo" : "inativo"}
            className={cn(
              "flex size-12 shrink-0 items-center justify-center rounded-full transition-colors",
              ativadas ? "bg-sucesso/10 text-sucesso" : "bg-muted",
            )}
          >
            <BellRing className="size-6 origin-top animate-[balanco_900ms_ease-in-out_250ms_both] motion-reduce:animate-none" aria-hidden />
          </span>
          <ul className="flex flex-1 flex-col gap-2.5">
            {AVISOS.map((a, i) => (
              <Surge key={a.quando} como="li" ordem={4 + i} className="flex flex-col">
                <span className="text-sm font-medium">{a.quando}</span>
                <span className="text-[13px] text-muted-foreground">{a.texto}</span>
              </Surge>
            ))}
          </ul>
        </div>
      </Surge>

      <Surge ordem={7} className="flex flex-col gap-3">
        {estado.tipo === "verificando" && <p className="text-sm text-muted-foreground">Verificando este navegador…</p>}

        {ativadas && (
          <p
            role="status"
            className="flex items-center gap-2 text-sm font-medium text-sucesso animate-in fade-in zoom-in-95 duration-300 motion-reduce:animate-none"
          >
            <CircleCheck className="size-4" />
            Notificações ativadas neste aparelho
          </p>
        )}

        {!ativadas && estado.tipo === "pronto" && (
          <Button type="button" size="lg" disabled={ocupado} onClick={permitir} className="h-11 w-fit rounded-md px-5">
            <BellRing />
            {ocupado ? "Aguardando a permissão…" : "Permitir notificações"}
          </Button>
        )}

        {estado.tipo === "bloqueado" && (
          <div className="flex flex-col gap-1 text-sm">
            <p className="flex items-center gap-2 font-medium">
              <BellOff className="size-4" />
              As notificações estão bloqueadas neste navegador
            </p>
            <p className="text-muted-foreground">
              Libere em configurações do site (cadeado ao lado do endereço → Notificações → Permitir) e ative depois em Minha conta.
            </p>
          </div>
        )}

        {estado.tipo === "instalar-ios" && (
          <div className="flex flex-col gap-1 text-sm">
            <p className="flex items-center gap-2 font-medium">
              <Smartphone className="size-4" />
              No iPhone, instale o FinView primeiro
            </p>
            <p className="text-muted-foreground">
              No Safari, toque em Compartilhar e em Adicionar à Tela de Início. Abra pelo ícone e ative em Minha conta.
            </p>
          </div>
        )}

        {estado.tipo === "sem-suporte" && (
          <p className="text-sm text-muted-foreground">
            Este navegador não aceita notificações. Você pode ativar depois em outro aparelho, em Minha conta.
          </p>
        )}

        {erro && <p className="text-sm text-critico">{erro}</p>}

        {!ativadas && (
          <button
            type="button"
            onClick={() => aoEscolher("depois")}
            className={cn(
              "w-fit text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline",
              escolha === "depois" && "text-foreground",
            )}
          >
            {escolha === "depois" ? "Combinado: você ativa depois em Minha conta" : "Agora não"}
          </button>
        )}
      </Surge>
    </div>
  );
}
