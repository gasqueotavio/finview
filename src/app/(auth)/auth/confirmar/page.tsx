import { Suspense } from "react";
import { Button } from "@/shared/ui/button";

export const metadata = { title: "Confirmar · FinView" };

// Destino do link do e-mail (via GET /auth/confirm). O link só é usado quando a pessoa clica:
// o pré-carregamento de links do Outlook/Gmail/WhatsApp abre a página, mas não clica.
export default function ConfirmarPage({ searchParams }: PageProps<"/auth/confirmar">) {
  return (
    <Suspense>
      <Conteudo searchParams={searchParams} />
    </Suspense>
  );
}

async function Conteudo({ searchParams }: Pick<PageProps<"/auth/confirmar">, "searchParams">) {
  const { token_hash: tokenHash, type } = await searchParams;
  const recuperacao = type === "recovery";
  const valido = typeof tokenHash === "string" && typeof type === "string";

  return (
    <>
      <h1 className="mb-1.5 text-2xl font-semibold tracking-[-0.02em]">{recuperacao ? "Criar nova senha" : "Confirmar e-mail"}</h1>
      <p className="mb-7 text-sm text-muted-foreground">
        {recuperacao
          ? "Continue para escolher a senha nova da sua conta."
          : "Confirme para ativar sua conta e começar a usar o FinView."}
      </p>
      {valido ? (
        <form method="post" action="/auth/confirm">
          <input type="hidden" name="token_hash" value={tokenHash} />
          <input type="hidden" name="type" value={type} />
          <Button size="lg" className="h-10 w-full rounded-md text-sm">
            {recuperacao ? "Continuar" : "Confirmar meu e-mail"}
          </Button>
        </form>
      ) : (
        <p className="text-sm text-critico">Link incompleto. Abra de novo o link do e-mail ou peça outro.</p>
      )}
    </>
  );
}
