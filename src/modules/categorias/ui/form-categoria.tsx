"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Check } from "lucide-react";
import { Campo, GrupoFormulario, RodapeFormulario, estiloInput } from "@/shared/componentes/campos";
import { Painel } from "@/shared/componentes/painel";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import type { CategoriaComUso } from "../dados";
import { CORES_CATEGORIA } from "../padrao";
import { MAX_NOME_CATEGORIA } from "../validacoes";
import {
  arquivarCategoria,
  criarCategoria,
  editarCategoria,
  excluirCategoria,
  reativarCategoria,
  type EstadoCategoria,
} from "../acoes";

const estadoInicial: EstadoCategoria = {};

/** Sem `categoria`: criação. Com: edição, mais arquivar/reativar/excluir. */
export function FormCategoria({ categoria }: { categoria?: CategoriaComUso }) {
  const [estado, acao, pendente] = useActionState(categoria ? editarCategoria : criarCategoria, estadoInicial);
  const [confirmando, setConfirmando] = useState<"arquivar" | "excluir" | null>(null);
  const v = estado.valores;
  const erro = (campo: string) => estado.erros?.[campo]?.[0];
  const padrao = categoria?.chave != null;
  const usos = categoria ? descreverUsos(categoria) : null;

  return (
    <>
      <form action={acao} className="flex flex-col">
        {categoria && <input type="hidden" name="id" value={categoria.id} />}
        <GrupoFormulario titulo="Categoria">
          <Campo rotulo="Nome" htmlFor="nome" erro={erro("nome")}>
            <Input
              id="nome"
              name="nome"
              required
              maxLength={MAX_NOME_CATEGORIA}
              autoFocus={!categoria}
              placeholder="Ex.: Mercado, Academia, Viagens"
              defaultValue={v?.nome ?? categoria?.nome ?? ""}
              aria-invalid={Boolean(erro("nome"))}
              className={estiloInput}
            />
          </Campo>
          <SeletorCor
            // Remonta ao voltar com erro, para mostrar a cor que a pessoa tinha escolhido.
            key={v?.cor}
            padrao={v?.cor ?? categoria?.cor ?? CORES_CATEGORIA[0]}
            erro={erro("cor")}
          />
        </GrupoFormulario>

        {/* Zona de perigo: separada do fluxo principal e com confirmação */}
        {categoria && (
          <GrupoFormulario
            titulo={categoria.arquivada ? "Reativar ou excluir" : "Arquivar ou excluir"}
            descricao={
              categoria.arquivada
                ? "Reative para voltar a escolhê-la nos formulários."
                : "Não usa mais? Arquive: ela sai das opções e as contas antigas continuam com ela."
            }
          >
            <div className="flex flex-wrap gap-2">
              {categoria.arquivada ? (
                // Envia o formulário principal (que já tem o id) para outra ação; não dá para aninhar <form>.
                <Button variant="outline" formAction={reativarCategoria} formNoValidate className="h-9 rounded-md">
                  Reativar categoria
                </Button>
              ) : (
                <Button type="button" variant="outline" className="h-9 rounded-md" onClick={() => setConfirmando("arquivar")}>
                  Arquivar categoria
                </Button>
              )}
              {!padrao && (
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 rounded-md border-critico/40 text-critico hover:bg-critico-suave hover:text-critico"
                  onClick={() => setConfirmando("excluir")}
                >
                  Excluir categoria
                </Button>
              )}
            </div>
            {padrao && (
              <p className="text-xs text-muted-foreground">
                Categorias que vêm com o FinView não podem ser excluídas, só arquivadas.
              </p>
            )}
          </GrupoFormulario>
        )}

        {estado.mensagem && (
          <p aria-live="polite" className="text-sm text-critico">
            {estado.mensagem}
          </p>
        )}

        <RodapeFormulario>
          <Button size="lg" disabled={pendente} className="h-11 w-full rounded-md px-5 text-sm md:h-10 md:w-auto">
            {pendente ? "Salvando…" : categoria ? "Salvar alterações" : "Criar categoria"}
          </Button>
        </RodapeFormulario>
      </form>

      {categoria && (
        <>
          <Painel
            aberto={confirmando === "arquivar"}
            aoMudar={(aberto) => !aberto && setConfirmando(null)}
            titulo="Arquivar categoria?"
            descricao={categoria.nome}
          >
            <form action={arquivarCategoria} className="flex flex-col gap-4">
              <input type="hidden" name="id" value={categoria.id} />
              <p className="text-sm text-muted-foreground">
                Ela deixa de aparecer na hora de escolher a categoria.
                {usos && ` ${usos.texto} ${usos.plural ? "continuam" : "continua"} com ela.`} Dá para reativar quando quiser.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Button type="button" size="lg" variant="outline" className="h-11 rounded-md text-sm" onClick={() => setConfirmando(null)}>
                  Voltar
                </Button>
                <BotaoConfirmar rotulo="Arquivar" pendente="Arquivando…" />
              </div>
            </form>
          </Painel>

          <Painel
            aberto={confirmando === "excluir"}
            aoMudar={(aberto) => !aberto && setConfirmando(null)}
            titulo="Excluir categoria?"
            descricao={categoria.nome}
          >
            <form action={excluirCategoria} className="flex flex-col gap-4">
              <input type="hidden" name="id" value={categoria.id} />
              <p className="text-sm">
                {usos
                  ? `${usos.texto} ${usos.plural ? "ficam" : "fica"} sem categoria. Para não perder essa organização, arquive em vez de excluir.`
                  : "Nenhuma conta usa esta categoria."}
              </p>
              <p className="text-[13px] text-muted-foreground">Essa ação não pode ser desfeita.</p>
              <div className="grid grid-cols-2 gap-2">
                <Button type="button" size="lg" variant="outline" className="h-11 rounded-md text-sm" onClick={() => setConfirmando(null)}>
                  Voltar
                </Button>
                <BotaoConfirmar rotulo="Excluir" pendente="Excluindo…" destrutivo />
              </div>
            </form>
          </Painel>
        </>
      )}
    </>
  );
}

function SeletorCor({ padrao, erro }: { padrao: string; erro?: string }) {
  // Uma cor fora da paleta (vinda do banco) continua disponível.
  const cores = CORES_CATEGORIA.includes(padrao) ? CORES_CATEGORIA : [padrao, ...CORES_CATEGORIA];

  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-[13px] font-medium">Cor</legend>
      <div className="flex flex-wrap gap-2">
        {cores.map((cor) => (
          <label key={cor} className="cursor-pointer">
            <input type="radio" name="cor" value={cor} defaultChecked={cor === padrao} className="peer sr-only" />
            <span className="sr-only">{cor}</span>
            <span
              aria-hidden
              className="flex size-8 items-center justify-center rounded-md ring-offset-2 ring-offset-background transition-shadow peer-checked:ring-2 peer-checked:ring-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-foreground/40 [&>svg]:opacity-0 peer-checked:[&>svg]:opacity-100"
              style={{ backgroundColor: cor }}
            >
              <Check className="size-4 text-white drop-shadow" strokeWidth={3} />
            </span>
          </label>
        ))}
      </div>
      {erro && <p className="text-xs text-critico">{erro}</p>}
    </fieldset>
  );
}

/** "3 lançamentos e 1 compromisso", ou null se nada usa a categoria. */
function descreverUsos({ lancamentos, compromissos }: CategoriaComUso) {
  const partes = [
    lancamentos > 0 && `${lancamentos} ${lancamentos === 1 ? "lançamento" : "lançamentos"}`,
    compromissos > 0 && `${compromissos} ${compromissos === 1 ? "compromisso" : "compromissos"}`,
  ].filter(Boolean);
  if (partes.length === 0) return null;
  return { texto: partes.join(" e "), plural: lancamentos + compromissos > 1 };
}

function BotaoConfirmar({ rotulo, pendente, destrutivo }: { rotulo: string; pendente: string; destrutivo?: boolean }) {
  // useFormStatus precisa estar dentro do <form>
  const { pending } = useFormStatus();
  return (
    <Button size="lg" variant={destrutivo ? "destructive" : "default"} disabled={pending} className="h-11 rounded-md text-sm">
      {pending ? pendente : rotulo}
    </Button>
  );
}
