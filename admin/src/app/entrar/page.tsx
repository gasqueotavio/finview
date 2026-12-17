import { FormEntrar } from "./form-entrar";

const AVISOS: Record<string, string> = {
  expirou: "A sessão do painel acabou. Entre de novo.",
  "sem-acesso": "Esta conta não tem acesso ao painel.",
  "sem-duas-etapas": "O painel exige a verificação em duas etapas. Ative em Minha conta, no FinView, e volte.",
};

export default async function Entrar({ searchParams }: { searchParams: Promise<{ motivo?: string }> }) {
  const { motivo } = await searchParams;
  const aviso = motivo ? AVISOS[motivo] : undefined;
  return (
    <main className="entrada">
      <h1>FinView · Administração</h1>
      <p className="apoio">Entre com a sua conta do FinView.</p>
      {aviso && <p className="aviso" role="status">{aviso}</p>}
      <FormEntrar />
    </main>
  );
}
