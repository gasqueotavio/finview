import type { NextRequest } from "next/server";
import { z } from "zod";
import { getUsuario } from "@/shared/sessao";
import { createClient } from "@/shared/db/server";
import { baixarComprovante } from "@/modules/lancamentos/server";

// Abre um comprovante: busca no Storage (com a sessão do usuário: o RLS barra os de outras
// pessoas), decifra no servidor e entrega o arquivo original. Nunca vai para cache.

export async function GET(request: NextRequest, { params }: RouteContext<"/comprovantes/[id]">) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return new Response("Não encontrado", { status: 404 });

  const usuario = await getUsuario();
  const supabase = await createClient();
  let arquivo: Awaited<ReturnType<typeof baixarComprovante>>;
  try {
    arquivo = await baixarComprovante(supabase, id.data, usuario.id);
  } catch (erro) {
    console.error("baixarComprovante falhou", { id: id.data, erro });
    return new Response("Não foi possível abrir o arquivo", { status: 500 });
  }
  if (!arquivo) return new Response("Não encontrado", { status: 404 });

  const baixar = request.nextUrl.searchParams.has("baixar");
  const nome = encodeURIComponent(arquivo.nome);

  return new Response(new Uint8Array(arquivo.conteudo), {
    headers: {
      "Content-Type": arquivo.tipo,
      "Content-Length": String(arquivo.conteudo.length),
      "Content-Disposition": `${baixar ? "attachment" : "inline"}; filename*=UTF-8''${nome}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      // Imagem enviada pelo usuário abre isolada, sem acesso ao site. (O tipo vem dos magic bytes:
      // SVG nunca é aceito.) PDF fica sem "sandbox": o Chrome se recusa a mostrar PDF com ele.
      ...(arquivo.tipo !== "application/pdf" && { "Content-Security-Policy": "default-src 'none'; img-src 'self'; sandbox" }),
    },
  });
}
