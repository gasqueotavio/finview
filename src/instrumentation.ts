import type { Instrumentation } from "next";

// Todo erro não tratado no servidor (página, ação, rota ou proxy) passa por aqui e vai para
// monitor_erros, com a mensagem limpa de dados da pessoa (ver src/modules/monitoramento).
// redirect() e notFound() não chegam aqui: o Next não os trata como erro.
export const onRequestError: Instrumentation.onRequestError = async (erro, requisicao, contexto) => {
  // O registro usa a chave de serviço do Supabase, que só existe no runtime Node.
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { registrarErro } = await import("@/modules/monitoramento/server");
  const e = erro as { message?: unknown; digest?: unknown };
  await registrarErro({
    origem: contexto.routeType,
    rota: requisicao.path,
    digest: typeof e.digest === "string" ? e.digest : undefined,
    mensagem: typeof e.message === "string" ? e.message : String(erro),
  });
};
