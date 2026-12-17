"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Copy, FileText, Image as IconeImagem, Loader2, Paperclip, Pencil, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { ACEITOS_NO_NAVEGADOR } from "@/shared/arquivo";
import { reduzirFoto } from "@/shared/imagem";
import { Campo, estiloInput } from "@/shared/componentes/campos";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { anexarComprovante, definirCodigoPagamento, removerComprovante, type EstadoAcao } from "../acoes";
import type { Lancamento } from "../dados";

/** Igual a TAMANHO_MAXIMO_COMPROVANTE no servidor (o limite de verdade é conferido lá). */
const TAMANHO_MAXIMO = 4 * 1024 * 1024;

const formatarTamanho = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;

/** Reduz fotos grandes e confere o tamanho. Devolve null (e avisa) se não couber. */
async function prepararArquivo(arquivo: File): Promise<File | null> {
  const pronto = await reduzirFoto(arquivo);
  if (pronto.size > TAMANHO_MAXIMO) {
    toast.error("O arquivo passa de 4 MB. Envie uma foto ou um PDF menor.");
    return null;
  }
  return pronto;
}

/** Coloca um File num <input type="file"> (o navegador não aceita atribuir `value`). */
function definirArquivo(input: HTMLInputElement, arquivo: File | null) {
  const dt = new DataTransfer();
  if (arquivo) dt.items.add(arquivo);
  input.files = dt.files;
}

// -----------------------------------------------------------------------------
// Formulário de novo gasto
// -----------------------------------------------------------------------------

/** Anexo opcional do formulário de novo gasto. `inicial`: o boleto lido pela IA. */
export function CampoArquivo({ inicial, erro, destaque }: { inicial?: File | null; erro?: string; destaque?: boolean }) {
  const entrada = useRef<HTMLInputElement>(null);
  // O boleto lido pela IA pode ter até 5 MB, mas o anexo aceita 4 MB (e a Vercel recusa o envio
  // acima de 4,5 MB, derrubando o salvamento). Grande demais: não anexa sozinho e avisa.
  const inicialGrandeDemais = Boolean(inicial && inicial.size > TAMANHO_MAXIMO);
  const [arquivo, setArquivo] = useState<File | null>(inicialGrandeDemais ? null : (inicial ?? null));
  const [preparando, iniciar] = useTransition();

  // O arquivo vive no estado; o input só espelha. Sem lista de dependências de propósito: quando a
  // ação devolve um erro, o React limpa o formulário (e o input) sem mudar este estado.
  useEffect(() => {
    const input = entrada.current;
    if (input && (input.files?.[0] ?? null) !== arquivo) definirArquivo(input, arquivo);
  });

  function escolher(novo: File | undefined) {
    if (!novo) return;
    iniciar(async () => setArquivo(await prepararArquivo(novo)));
  }

  return (
    <Campo
      rotulo="Arquivo"
      htmlFor="arquivo"
      erro={erro}
      destaque={destaque && arquivo === inicial}
      ajuda={
        inicialGrandeDemais && !arquivo
          ? `O boleto lido tem ${formatarTamanho(inicial!.size)} e não foi anexado: o limite é 4 MB. Os campos lidos continuam preenchidos.`
          : "Boleto, recibo ou nota. PDF ou foto, até 4 MB. Fica guardado cifrado."
      }
    >
      <input
        ref={entrada}
        id="arquivo"
        name="arquivo"
        type="file"
        accept={ACEITOS_NO_NAVEGADOR}
        className="sr-only"
        onChange={(e) => escolher(e.target.files?.[0])}
      />
      {arquivo ? (
        <div className="flex h-10 items-center gap-2 rounded-md border bg-card px-3 text-sm">
          <IconeDoTipo tipo={arquivo.type} />
          <span className="min-w-0 flex-1 truncate">{arquivo.name}</span>
          <span className="shrink-0 text-xs text-muted-foreground">{formatarTamanho(arquivo.size)}</span>
          <button
            type="button"
            onClick={() => setArquivo(null)}
            aria-label="Remover arquivo"
            className="-mr-1 flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          disabled={preparando}
          onClick={() => entrada.current?.click()}
          className="h-10 w-fit rounded-md"
        >
          {preparando ? <Loader2 className="animate-spin" /> : <Paperclip />}
          Anexar arquivo
        </Button>
      )}
    </Campo>
  );
}

// -----------------------------------------------------------------------------
// Painel do lançamento
// -----------------------------------------------------------------------------

/** Linha digitável ou Pix: copiar na hora de pagar, adicionar, trocar ou remover. */
export function CodigoPagamento({ l }: { l: Lancamento }) {
  const [editando, setEditando] = useState(false);
  const pendente = l.situacao === "pendente" || l.situacao === "atrasado";

  if (editando) return <FormCodigo l={l} aoConcluir={() => setEditando(false)} />;

  if (!l.codigoPagamento) {
    // Depois de pago, não faz sentido pedir o código.
    if (!pendente) return null;
    return (
      <Button variant="ghost" size="sm" className="-ml-2 w-fit rounded-md text-muted-foreground" onClick={() => setEditando(true)}>
        <Copy />
        Adicionar linha digitável ou Pix
      </Button>
    );
  }

  const pix = !/^\d+$/.test(l.codigoPagamento);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(l.codigoPagamento!);
      toast.success(pix ? "Pix copia e cola copiado" : "Linha digitável copiada", {
        description: "Cole no aplicativo do banco para pagar.",
      });
    } catch {
      toast.error("Não foi possível copiar. Selecione o código e copie à mão.");
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-md border bg-muted/30 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] text-muted-foreground">{pix ? "Pix copia e cola" : "Linha digitável"}</span>
        <Button variant="ghost" size="sm" className="-mr-2 h-7 rounded-md text-muted-foreground" onClick={() => setEditando(true)}>
          <Pencil />
          Alterar
        </Button>
      </div>
      <p className="dinheiro line-clamp-3 font-mono text-xs break-all select-all">{l.codigoPagamento}</p>
      {pendente && (
        <Button size="lg" variant="outline" className="h-10 rounded-md text-sm" onClick={copiar}>
          <Copy />
          Copiar código
        </Button>
      )}
    </div>
  );
}

function FormCodigo({ l, aoConcluir }: { l: Lancamento; aoConcluir: () => void }) {
  const [estado, acao, pendente] = useActionState(async (anterior: EstadoAcao, dados: FormData) => {
    const r = await definirCodigoPagamento(anterior, dados);
    if (r.ok) aoConcluir();
    return r;
  }, {});
  const erro = estado.erros?.codigo?.[0] ?? estado.mensagem;

  return (
    <form action={acao} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={l.id} />
      <Campo rotulo="Linha digitável ou Pix copia e cola" htmlFor="codigo-pagamento" erro={erro} ajuda="Deixe vazio para remover.">
        <Input
          id="codigo-pagamento"
          name="codigo"
          autoFocus
          maxLength={512}
          defaultValue={estado.valores?.codigo ?? l.codigoPagamento ?? ""}
          aria-invalid={Boolean(erro)}
          className={`${estiloInput} font-mono`}
        />
      </Campo>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" className="h-10 rounded-md" onClick={aoConcluir}>
          Cancelar
        </Button>
        <Button disabled={pendente} className="h-10 rounded-md">
          {pendente ? "Salvando…" : "Salvar código"}
        </Button>
      </div>
    </form>
  );
}

/** Arquivos do lançamento: abrir, anexar outro, remover. */
export function ComprovantesLancamento({ l }: { l: Lancamento }) {
  const entrada = useRef<HTMLInputElement>(null);
  const [ocupado, iniciar] = useTransition();
  const [removendo, setRemovendo] = useState<string | null>(null);
  const cheio = l.comprovantes.length >= 5;

  function anexar(arquivo: File | undefined) {
    if (!arquivo) return;
    iniciar(async () => {
      const pronto = await prepararArquivo(arquivo);
      if (!pronto) return;
      const dados = new FormData();
      dados.set("lancamentoId", l.id);
      dados.set("arquivo", pronto);
      try {
        const r = await anexarComprovante(dados);
        if (r.ok) toast.success("Arquivo anexado");
        else toast.error(r.mensagem ?? "Não foi possível anexar o arquivo.");
      } catch {
        // Requisição barrada antes de chegar à action (ex.: grande demais para o servidor).
        toast.error("Não foi possível enviar o arquivo. Tente uma foto ou um PDF menor.");
      }
    });
  }

  function remover(id: string) {
    setRemovendo(id);
    iniciar(async () => {
      const r = await removerComprovante(id);
      setRemovendo(null);
      if (r.ok) toast("Arquivo removido");
      else toast.error(r.mensagem ?? "Não foi possível remover o arquivo.");
    });
  }

  return (
    <div className="flex flex-col gap-2">
      {l.comprovantes.length > 0 && (
        <ul className="divide-y rounded-md border">
          {l.comprovantes.map((c) => (
            <li key={c.id} className="flex items-center gap-2 py-1 pr-1 pl-3 text-[13px]">
              <IconeDoTipo tipo={c.tipo} />
              <a
                href={`/comprovantes/${c.id}`}
                target="_blank"
                rel="noopener"
                className="min-w-0 flex-1 truncate py-1.5 font-medium underline-offset-4 hover:underline"
              >
                {c.nome}
              </a>
              <span className="shrink-0 text-xs text-muted-foreground">{formatarTamanho(c.tamanho)}</span>
              <button
                type="button"
                disabled={ocupado}
                onClick={() => remover(c.id)}
                aria-label={`Remover ${c.nome}`}
                className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-critico-suave hover:text-critico disabled:opacity-50"
              >
                {removendo === c.id ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={entrada}
        type="file"
        accept={ACEITOS_NO_NAVEGADOR}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const arquivo = e.target.files?.[0];
          e.target.value = ""; // permite escolher o mesmo arquivo de novo
          anexar(arquivo);
        }}
      />
      {!cheio && (
        <Button
          variant="ghost"
          size="sm"
          disabled={ocupado}
          className="-ml-2 w-fit rounded-md text-muted-foreground"
          onClick={() => entrada.current?.click()}
        >
          {ocupado && removendo === null ? <Loader2 className="animate-spin" /> : <Paperclip />}
          {l.comprovantes.length > 0 ? "Anexar outro arquivo" : "Anexar boleto ou comprovante"}
        </Button>
      )}
    </div>
  );
}

function IconeDoTipo({ tipo }: { tipo: string }) {
  return tipo === "application/pdf" ? (
    <FileText className="size-4 shrink-0 text-muted-foreground" />
  ) : (
    <IconeImagem className="size-4 shrink-0 text-muted-foreground" />
  );
}
