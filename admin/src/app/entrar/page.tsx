import { Aviso } from "@/lib/ui";
import { BotaoGoogle } from "./botao-google";
import { TelaEntrada } from "./tela";

const AVISOS: Record<string, { tipo: "info" | "erro"; texto: string }> = {
  expirou: { tipo: "info", texto: "A sessão do painel acabou. Entre de novo." },
  "sem-acesso": { tipo: "erro", texto: "Esta conta não tem acesso ao painel." },
  "sem-duas-etapas": {
    tipo: "erro",
    texto: "O painel exige a verificação em duas etapas. Ative em Minha conta, no FinView, e volte.",
  },
  google: { tipo: "erro", texto: "Não foi possível entrar com o Google. Tente de novo." },
};

export default async function Entrar({ searchParams }: { searchParams: Promise<{ motivo?: string; erro?: string }> }) {
  const { motivo, erro } = await searchParams;
  const aviso = AVISOS[motivo ?? erro ?? ""];
  return (
    <TelaEntrada>
      {aviso && (
        <div className="mb-6">
          <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>
        </div>
      )}
      <h1 className="mb-1.5 text-2xl font-semibold tracking-[-0.02em]">Painel de administração</h1>
      <p className="mb-7 text-sm text-muted-foreground">Entre com a mesma conta Google do FinView. Depois, o código do app autenticador.</p>
      <BotaoGoogle />
    </TelaEntrada>
  );
}
