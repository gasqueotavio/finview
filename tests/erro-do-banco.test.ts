import { describe, expect, it } from "vitest";
import { erroDoBanco } from "@/shared/db/erro";

describe("erroDoBanco", () => {
  it("transforma o erro do PostgREST num Error com código, mensagem, detalhe e dica", () => {
    const original = { code: "42703", message: "column vw_lancamentos.cartao_id does not exist", details: null, hint: "Perhaps you meant ..." };
    const e = erroDoBanco(original);
    expect(e).toBeInstanceOf(Error);
    expect(e.message).toBe("[42703] column vw_lancamentos.cartao_id does not exist (dica: Perhaps you meant ...)");
    expect(e.cause).toBe(original);
  });

  it("funciona com o erro do Storage (só mensagem) e com valores estranhos", () => {
    expect(erroDoBanco({ message: "Object not found", statusCode: "404" }).message).toBe("Object not found");
    expect(erroDoBanco({ code: "PGRST116", message: "", details: "  " }).message).toBe("[PGRST116] Erro do banco de dados sem mensagem");
    expect(erroDoBanco("falhou").message).toBe("falhou");
  });

  it("devolve um Error comum como veio", () => {
    const e = new Error("rede caiu");
    expect(erroDoBanco(e)).toBe(e);
  });
});
