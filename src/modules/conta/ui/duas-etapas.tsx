"use client";

import { useActionState, useState } from "react";
import { Check, Copy, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Painel } from "@/shared/componentes/painel";
import { Button } from "@/shared/ui/button";
import {
  concluirDuasEtapas,
  desativarDuasEtapas,
  iniciarDuasEtapas,
  trocarCodigo,
  type EstadoAtivacao,
  type EstadoCodigo,
} from "../acoes";
import { CampoCodigo } from "./campo-codigo";
import { useConfirmarIdentidade, type PropsConfirmacao } from "./confirmar-identidade";

type Janela = "ativar" | "codigo" | "desativar";

const TITULOS: Record<Janela, string> = {
  ativar: "Ativar a verificação em duas etapas",
  codigo: "Novo código de recuperação",
  desativar: "Desativar a verificação em duas etapas?",
};

export function DuasEtapas({ ativo, temCodigo, ...confirmacao }: { ativo: boolean; temCodigo: boolean } & PropsConfirmacao) {
  // Separados: o conteúdo continua na tela durante a animação de fechar.
  const [janela, setJanela] = useState<Janela>("ativar");
  const [aberto, setAberto] = useState(false);
  const fechar = () => setAberto(false);
  const abrir = (qual: Janela) => {
    setJanela(qual);
    setAberto(true);
  };

  return (
    <div className="flex flex-col gap-3">
      {ativo ? (
        <>
          <p className="flex items-center gap-2 text-sm">
            <ShieldCheck className="size-4 shrink-0" />
            Ativada. Ao entrar, pedimos também o código do app autenticador.
          </p>
          {!temCodigo && (
            <p className="text-sm text-critico">
              Você não tem código de recuperação. Sem ele, perder o celular é perder o acesso à conta.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Botao onClick={() => abrir("codigo")}>{temCodigo ? "Gerar outro código de recuperação" : "Gerar código de recuperação"}</Botao>
            <Botao onClick={() => abrir("desativar")}>Desativar</Botao>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Com ela, só a senha não basta para entrar: é preciso também um código do seu celular.
          </p>
          <Botao onClick={() => abrir("ativar")}>Ativar</Botao>
        </>
      )}

      <Painel aberto={aberto} aoMudar={setAberto} titulo={TITULOS[janela]}>
        {janela === "ativar" && <Ativar confirmacao={confirmacao} aoFechar={fechar} />}
        {janela === "codigo" && <NovoCodigo confirmacao={confirmacao} aoFechar={fechar} />}
        {janela === "desativar" && <Desativar confirmacao={confirmacao} aoFechar={fechar} />}
      </Painel>
    </div>
  );
}

function Botao(props: React.ComponentProps<typeof Button>) {
  return <Button type="button" variant="outline" className="h-9 w-fit rounded-md bg-card px-3" {...props} />;
}

type PropsJanela = { confirmacao: PropsConfirmacao; aoFechar: () => void };

/** 1. Confirma quem é; 2. lê o QR code e digita o primeiro código; 3. guarda o código de recuperação. */
function Ativar({ confirmacao, aoFechar }: PropsJanela) {
  const [inicio, iniciar, iniciando] = useActionState<EstadoAtivacao, FormData>(iniciarDuasEtapas, {});
  const [fim, concluir, concluindo] = useActionState<EstadoCodigo, FormData>(concluirDuasEtapas, {});
  const identidade = useConfirmarIdentidade(confirmacao, inicio);

  if (fim.concluido) return <MostrarCodigo codigo={fim.codigo} aoFechar={aoFechar} />;

  if (inicio.fator) {
    return (
      <form key="codigo" action={concluir} className="flex flex-col gap-4">
        <p className="text-sm">
          No app autenticador do celular (Google Authenticator, Microsoft Authenticator, 1Password…), adicione uma conta e leia
          este QR code:
        </p>
        {/* Fundo branco também no tema escuro: a câmera precisa do contraste. */}
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG embutido (data:), sem o que otimizar */}
        <img src={inicio.fator.qr} alt="QR code para o app autenticador" className="size-44 self-center rounded-md border bg-white p-2" />
        <p className="text-[13px] text-muted-foreground">
          Está no próprio celular? Adicione a conta digitando esta chave:{" "}
          <span className="dinheiro break-all text-foreground select-all">{inicio.fator.segredo}</span>
        </p>
        <input type="hidden" name="fatorId" value={inicio.fator.id} />
        <CampoCodigo id="codigo-ativacao" autoFocus />
        <Mensagem texto={fim.mensagem} />
        <Rodape aoFechar={aoFechar} pendente={concluindo} rotulo="Ativar" />
      </form>
    );
  }

  return (
    <form key="identidade" action={iniciar} className="flex flex-col gap-4">
      <p className="text-sm">Você vai precisar de um app autenticador no celular. Primeiro, confirme que é você.</p>
      {identidade.campo}
      <Mensagem texto={inicio.mensagem} />
      <Rodape aoFechar={aoFechar} pendente={iniciando} bloqueado={!identidade.pronto} rotulo="Continuar" />
    </form>
  );
}

function NovoCodigo({ confirmacao, aoFechar }: PropsJanela) {
  const [estado, acao, pendente] = useActionState<EstadoCodigo, FormData>(trocarCodigo, {});
  const identidade = useConfirmarIdentidade(confirmacao, estado);
  if (estado.concluido) return <MostrarCodigo codigo={estado.codigo} aoFechar={aoFechar} />;
  return (
    <form action={acao} className="flex flex-col gap-4">
      <p className="text-sm">O código anterior, se houver, deixa de valer.</p>
      {identidade.campo}
      <Mensagem texto={estado.mensagem} />
      <Rodape aoFechar={aoFechar} pendente={pendente} bloqueado={!identidade.pronto} rotulo="Gerar código" />
    </form>
  );
}

function Desativar({ confirmacao, aoFechar }: PropsJanela) {
  const [estado, acao, pendente] = useActionState<EstadoCodigo, FormData>(async (anterior, formData) => {
    const resposta = await desativarDuasEtapas(anterior, formData);
    if (resposta.concluido) {
      toast.success("Verificação em duas etapas desativada");
      aoFechar();
    }
    return resposta;
  }, {});
  const identidade = useConfirmarIdentidade(confirmacao, estado);
  return (
    <form action={acao} className="flex flex-col gap-4">
      <p className="text-sm">Quem descobrir sua senha vai conseguir entrar na sua conta sem o seu celular.</p>
      {identidade.campo}
      <Mensagem texto={estado.mensagem} />
      <Rodape aoFechar={aoFechar} pendente={pendente} bloqueado={!identidade.pronto} rotulo="Desativar" />
    </form>
  );
}

function MostrarCodigo({ codigo, aoFechar }: { codigo?: string; aoFechar: () => void }) {
  const [copiado, setCopiado] = useState(false);

  if (!codigo) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm">
          A verificação em duas etapas está ativa, mas não conseguimos criar o código de recuperação. Gere um em Minha conta
          antes de sair: sem ele, perder o celular é perder o acesso.
        </p>
        <Button type="button" size="lg" className="h-11 rounded-md text-sm" onClick={aoFechar}>
          Entendi
        </Button>
      </div>
    );
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(codigo!);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      toast.error("Não foi possível copiar. Anote o código.");
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm">
        Guarde este código de recuperação fora do celular, num papel ou gerenciador de senhas. Ele só aparece agora.
      </p>
      <div className="flex items-center justify-between gap-3 rounded-md border bg-muted px-3 py-3">
        <span className="dinheiro text-sm break-all select-all">{codigo}</span>
        <Button type="button" variant="outline" size="sm" className="h-9 rounded-md" onClick={copiar}>
          {copiado ? <Check /> : <Copy />}
          {copiado ? "Copiado" : "Copiar"}
        </Button>
      </div>
      <p className="text-[13px] text-muted-foreground">
        Se perder o celular, use-o no lugar do código do app. Ele vale uma vez e desliga a verificação, para você ativar de novo
        no aparelho novo. Sem o celular e sem este código, você perde o acesso à conta.
      </p>
      <Button type="button" size="lg" className="h-11 rounded-md text-sm" onClick={aoFechar}>
        Já guardei
      </Button>
    </div>
  );
}

function Mensagem({ texto }: { texto?: string }) {
  return texto ? (
    <p aria-live="polite" className="text-sm text-critico">
      {texto}
    </p>
  ) : null;
}

function Rodape({ aoFechar, pendente, bloqueado, rotulo }: { aoFechar: () => void; pendente: boolean; bloqueado?: boolean; rotulo: string }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Button type="button" size="lg" variant="outline" className="h-11 rounded-md text-sm" onClick={aoFechar}>
        Voltar
      </Button>
      <Button size="lg" disabled={pendente || bloqueado} className="h-11 rounded-md text-sm">
        {pendente ? "Aguarde…" : rotulo}
      </Button>
    </div>
  );
}
