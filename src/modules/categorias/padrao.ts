// Categorias criadas para toda conta nova (e usadas pela leitura de boletos com IA).

export type ChaveCategoria = (typeof CATEGORIAS_PADRAO)[number]["chave"];

export const CATEGORIAS_PADRAO = [
  { chave: "moradia", nome: "Moradia", cor: "#0ea5e9" },
  { chave: "contas_consumo", nome: "Contas de consumo", cor: "#f59e0b" },
  { chave: "saude", nome: "Saúde", cor: "#ef4444" },
  { chave: "seguros", nome: "Seguros e proteção", cor: "#6366f1" },
  { chave: "transporte", nome: "Transporte", cor: "#14b8a6" },
  { chave: "educacao", nome: "Educação", cor: "#8b5cf6" },
  { chave: "assinaturas", nome: "Assinaturas e streaming", cor: "#ec4899" },
  { chave: "financeiro", nome: "Cartões, bancos e dívidas", cor: "#64748b" },
  { chave: "impostos", nome: "Impostos e taxas", cor: "#b45309" },
  { chave: "familia", nome: "Família e casa", cor: "#22c55e" },
  { chave: "pets", nome: "Pets", cor: "#a16207" },
  { chave: "cuidados", nome: "Cuidados pessoais", cor: "#d946ef" },
  { chave: "alimentacao", nome: "Alimentação", cor: "#84cc16" },
  { chave: "investimentos", nome: "Previdência e investimentos", cor: "#0f766e" },
  { chave: "contribuicoes", nome: "Doações e contribuições", cor: "#78716c" },
  { chave: "outros", nome: "Outros", cor: "#94a3b8" },
] as const;

/** Cores oferecidas ao criar ou editar uma categoria: as do catálogo e mais algumas. */
export const CORES_CATEGORIA = [
  ...new Set<string>([...CATEGORIAS_PADRAO.map((c) => c.cor), "#dc2626", "#ea580c", "#ca8a04", "#2563eb", "#7c3aed", "#be185d"]),
];
