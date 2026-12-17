import Link from "next/link";
import { estiloBotao } from "@/lib/ui";
import { TelaEntrada } from "./entrar/tela";

export default function NaoEncontrado() {
  return (
    <TelaEntrada>
      <h1 className="mb-1.5 text-2xl font-semibold tracking-[-0.02em]">Não encontrado</h1>
      <p className="mb-7 text-sm text-muted-foreground">A página ou a conta não existe (talvez tenha sido excluída).</p>
      <Link href="/" className={estiloBotao("contorno", "grande")}>
        Voltar ao painel
      </Link>
    </TelaEntrada>
  );
}
