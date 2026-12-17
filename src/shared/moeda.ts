// Moeda em que a pessoa vê os valores (escolhida nas boas-vindas ou em Minha conta).
// Sempre um código ISO 4217 ("BRL", "EUR", "USD"...): é o que o Intl sabe formatar.
// O formato dos números continua o brasileiro (1.234,56), como o resto do app.

export const MOEDA_PADRAO = "BRL";

/** As três opções em destaque nas boas-vindas; qualquer outra entra em "Outra moeda". */
export const MOEDAS_PRINCIPAIS = [
  { codigo: "BRL", nome: "Real", exemplo: "R$ 1.234,56" },
  { codigo: "EUR", nome: "Euro", exemplo: "€ 1.234,56" },
  { codigo: "USD", nome: "Dólar americano", exemplo: "US$ 1.234,56" },
] as const;

const formatadores = new Map<string, Intl.NumberFormat>();

/** Formatador da moeda (um por código, reaproveitado). Código inválido cai no real. */
export function formatadorDe(moeda: string = MOEDA_PADRAO): Intl.NumberFormat {
  let f = formatadores.get(moeda);
  if (!f) {
    try {
      f = new Intl.NumberFormat("pt-BR", { style: "currency", currency: moeda });
    } catch {
      return formatadorDe(MOEDA_PADRAO);
    }
    formatadores.set(moeda, f);
  }
  return f;
}

/** "R$", "€", "US$", "ARS"... como aparece antes do valor. */
export function simboloDaMoeda(moeda: string = MOEDA_PADRAO): string {
  return formatadorDe(moeda).formatToParts(0).find((p) => p.type === "currency")?.value ?? moeda;
}

let todas: string[] | null = null;

/** Códigos que o navegador/servidor sabe formatar (ISO 4217). */
function codigosConhecidos(): string[] {
  todas ??= typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("currency") : MOEDAS_PRINCIPAIS.map((m) => m.codigo);
  return todas;
}

export function moedaValida(codigo: unknown): codigo is string {
  return typeof codigo === "string" && /^[A-Z]{3}$/.test(codigo) && codigosConhecidos().includes(codigo);
}

const nomes = (() => {
  try {
    return new Intl.DisplayNames("pt-BR", { type: "currency" });
  } catch {
    return null;
  }
})();

/** "Peso argentino", "Libra esterlina"... (o próprio código se o Intl não souber o nome). */
export function nomeDaMoeda(codigo: string): string {
  const nome = nomes?.of(codigo);
  return nome && nome !== codigo ? nome.charAt(0).toUpperCase() + nome.slice(1) : codigo;
}

export type OpcaoMoeda = { codigo: string; nome: string; simbolo: string };

/** Todas as moedas, para a busca de "Outra moeda". */
export function listarMoedas(): OpcaoMoeda[] {
  return codigosConhecidos()
    .map((codigo) => ({ codigo, nome: nomeDaMoeda(codigo), simbolo: simboloDaMoeda(codigo) }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

/** Código e nome das que não são as principais (para o seletor de Minha conta). */
export function outrasMoedas(): { codigo: string; nome: string }[] {
  const principais: readonly string[] = MOEDAS_PRINCIPAIS.map((m) => m.codigo);
  return listarMoedas()
    .filter((m) => !principais.includes(m.codigo))
    .map(({ codigo, nome }) => ({ codigo, nome }));
}

const semAcento = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

/**
 * Busca do que a pessoa digitou em "Outra moeda": pelo código ("ars"), pelo nome
 * ("peso argentino", sem acento também) ou pelo símbolo ("£"). Os mais exatos primeiro.
 */
export function buscarMoedas(texto: string, lista: OpcaoMoeda[] = listarMoedas()): OpcaoMoeda[] {
  const busca = semAcento(texto);
  if (!busca) return [];
  const pontuar = (m: OpcaoMoeda) => {
    const nome = semAcento(m.nome);
    if (m.codigo.toLowerCase() === busca || m.simbolo.toLowerCase() === busca) return 0;
    if (nome === busca) return 1;
    if (nome.startsWith(busca) || m.codigo.toLowerCase().startsWith(busca)) return 2;
    if (nome.split(/\s+/).some((p) => p.startsWith(busca))) return 3;
    if (nome.includes(busca)) return 4;
    return -1;
  };
  return lista
    .map((m) => [m, pontuar(m)] as const)
    .filter(([, p]) => p >= 0)
    .sort((a, b) => a[1] - b[1])
    .map(([m]) => m);
}
