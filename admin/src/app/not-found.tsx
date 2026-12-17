import Link from "next/link";

export default function NaoEncontrado() {
  return (
    <main className="entrada">
      <h1>Não encontrado</h1>
      <p className="apoio">A página ou a conta não existe (talvez tenha sido excluída).</p>
      <Link href="/">Voltar ao painel</Link>
    </main>
  );
}
