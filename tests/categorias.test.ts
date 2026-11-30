import { describe, expect, it } from "vitest";
import { categoriaSchema } from "@/modules/categorias/validacoes";
import { normalizarTexto } from "@/shared/texto";
import { CATEGORIAS_PADRAO, CORES_CATEGORIA } from "@/modules/categorias";

describe("normalizarTexto", () => {
  it("ignora maiúsculas, acentos e espaços repetidos", () => {
    expect(normalizarTexto("  Saúde ")).toBe(normalizarTexto("saude"));
    expect(normalizarTexto("Cartões,  bancos")).toBe(normalizarTexto("cartoes, BANCOS"));
  });

  it("diferencia nomes diferentes", () => {
    expect(normalizarTexto("Mercado")).not.toBe(normalizarTexto("Mercados"));
  });
});

describe("categoriaSchema", () => {
  it("aceita nome e cor válidos, tirando os espaços das pontas", () => {
    expect(categoriaSchema.parse({ nome: "  Mercado ", cor: "#0ea5e9" })).toEqual({ nome: "Mercado", cor: "#0ea5e9" });
  });

  it("recusa nome vazio ou longo demais", () => {
    expect(categoriaSchema.safeParse({ nome: "   ", cor: "#0ea5e9" }).success).toBe(false);
    expect(categoriaSchema.safeParse({ nome: "a".repeat(41), cor: "#0ea5e9" }).success).toBe(false);
  });

  it("recusa cor fora do formato que o banco aceita", () => {
    for (const cor of ["red", "#fff", "#0ea5e9; drop", "", "0ea5e9"]) {
      expect(categoriaSchema.safeParse({ nome: "Mercado", cor }).success).toBe(false);
    }
  });
});

describe("paleta", () => {
  it("só tem cores válidas, sem repetição, e inclui as do catálogo", () => {
    expect(new Set(CORES_CATEGORIA).size).toBe(CORES_CATEGORIA.length);
    for (const cor of CORES_CATEGORIA) expect(cor).toMatch(/^#[0-9a-f]{6}$/);
    for (const c of CATEGORIAS_PADRAO) expect(CORES_CATEGORIA).toContain(c.cor);
  });
});
