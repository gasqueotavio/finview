import Link from "next/link";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { Suspense } from "react";
import { FormNovaSenha } from "@/modules/auth/ui/form-redefinir-senha";
import { COOKIE_RECUPERACAO, marcaDeRecuperacaoValida } from "@/modules/auth/server";
import { createClient } from "@/shared/db/server";

export const metadata = { title: "Criar nova senha · FinView" };

export default function RedefinirSenhaPage() {
  return (
    <>
      <h1 className="mb-1.5 text-2xl font-semibold tracking-[-0.02em]">Criar nova senha</h1>
      <Suspense>
        <Conteudo />
      </Suspense>
    </>
  );
}

// Só quem chegou pelo link de "Esqueci minha senha" (sessão marcada em /auth/confirm) troca a
// senha aqui. Uma sessão aberta qualquer não basta: sem saber a senha atual, ela tomaria a conta.
async function Conteudo() {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  const marca = (await cookies()).get(COOKIE_RECUPERACAO)?.value;

  if (!userId || !marcaDeRecuperacaoValida(marca, userId)) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          Para trocar a senha, peça um link em &ldquo;Esqueci minha senha&rdquo; e abra-o em até 30 minutos. É assim que
          confirmamos que a troca é sua.
        </p>
        <Link
          href="/esqueci-senha"
          className="flex h-10 items-center justify-center rounded-md bg-primary text-sm font-medium text-primary-foreground"
        >
          Pedir o link
        </Link>
      </div>
    );
  }

  return (
    <>
      <p className="mb-7 text-sm text-muted-foreground">
        Escolha uma senha nova. Os outros aparelhos conectados à sua conta serão desconectados em até 1 hora.
      </p>
      <FormNovaSenha />
    </>
  );
}
