import { describe, expect, it } from "vitest";
import { VERSAO_POLITICA, precisaAvisoPolitica } from "@/modules/conta";

describe("aviso da Política de Privacidade", () => {
  it("avisa quem tinha conta antes da versão e ainda não viu", () => {
    expect(precisaAvisoPolitica(undefined, "2026-10-26T13:00:00Z")).toBe(true);
    expect(precisaAvisoPolitica("2026-11-03", "2026-10-26T13:00:00Z")).toBe(true);
  });

  it("não avisa quem já viu esta versão", () => {
    expect(precisaAvisoPolitica(VERSAO_POLITICA, "2026-10-26T13:00:00Z")).toBe(false);
  });

  it("não avisa quem criou a conta a partir da vigência (aceitou no cadastro)", () => {
    expect(precisaAvisoPolitica(undefined, `${VERSAO_POLITICA}T08:00:00Z`)).toBe(false);
    expect(precisaAvisoPolitica(undefined, "2027-01-10T08:00:00Z")).toBe(false);
  });
});
