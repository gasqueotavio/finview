// Balanço mês a mês: quanto entrou, quanto saiu, quanto sobrou e como o mês fechou.
// Puro (sem banco): a tela monta com os totais por mês e os testes conferem as regras.
import { somarMeses } from "@/shared/formato";

/** Sobra abaixo desta fração do que entra é "apertado": pouca folga para um imprevisto. */
export const FOLGA_MINIMA = 0.1;

export type Situacao =
  /** Sobrou pelo menos 10% do que entrou. */
  | "folga"
  /** Sobrou, mas menos de 10%. */
  | "apertado"
  /** Saiu mais do que entrou. */
  | "negativo"
  /** Nenhuma renda cadastrada no mês: não dá para dizer como fechou. */
  | "sem_renda";

/** Mês já terminado, o mês de hoje ou um mês que ainda vem (os dois últimos são previsão). */
export type Tempo = "passado" | "atual" | "futuro";

export type MesDoBalanco = {
  /** "AAAA-MM" */
  mes: string;
  entrou: number;
  saiu: number;
  /** entrou − saiu */
  sobra: number;
  /** sobra / entrou (null sem renda) */
  fracao: number | null;
  situacao: Situacao;
  tempo: Tempo;
  /** Algum valor ainda é estimativa (renda variável ainda não recebida). */
  estimado: boolean;
};

const arredondar = (n: number) => Math.round(n * 100) / 100;

export function classificar(entrou: number, saiu: number): Situacao {
  if (entrou <= 0) return "sem_renda";
  const sobra = entrou - saiu;
  if (sobra < 0) return "negativo";
  return sobra / entrou < FOLGA_MINIMA ? "apertado" : "folga";
}

/**
 * O mês da URL (?mes=AAAA-MM) ou, se inválido, o mês de hoje. Ano entre 2000 e 2100: o JS trata
 * anos de 0 a 99 como 1900+ e o Postgres não aceita datas além de 9999.
 */
export function mesDaUrl(valor: unknown, hoje: string) {
  return typeof valor === "string" && /^(20\d{2}|2100)-(0[1-9]|1[0-2])$/.test(valor) ? valor : hoje.slice(0, 7);
}

/** Meses "AAAA-MM" de `antes` meses antes até `depois` meses depois de `referencia` ("AAAA-MM"). */
export function mesesAoRedor(referencia: string, antes: number, depois: number) {
  return Array.from({ length: antes + depois + 1 }, (_, i) => somarMeses(`${referencia}-01`, i - antes).slice(0, 7));
}

export function montarBalanco(
  meses: string[],
  entradas: Map<string, { total: number; estimado: boolean }>,
  saidas: Map<string, { total: number }>,
  hoje: string,
): MesDoBalanco[] {
  const mesDeHoje = hoje.slice(0, 7);
  return meses.map((mes) => {
    const entrada = entradas.get(mes);
    const entrou = arredondar(entrada?.total ?? 0);
    const saiu = arredondar(saidas.get(mes)?.total ?? 0);
    const sobra = arredondar(entrou - saiu);
    return {
      mes,
      entrou,
      saiu,
      sobra,
      fracao: entrou > 0 ? sobra / entrou : null,
      situacao: classificar(entrou, saiu),
      tempo: mes < mesDeHoje ? "passado" : mes === mesDeHoje ? "atual" : "futuro",
      estimado: Boolean(entrada?.estimado),
    };
  });
}

/**
 * Título e frase do destaque, no tempo verbal certo (fechou / deve fechar).
 * `temRenda`: a pessoa tem renda cadastrada (o mês só não tem entrada prevista).
 */
export function descreverMes(m: MesDoBalanco, temRenda = false): { titulo: string; frase: string } {
  const fechou = m.tempo === "passado";
  // Para baixo: 9,6% não pode virar "10%" num mês apertado (o limite do azul é 10%).
  const pct = m.fracao === null ? 0 : Math.floor(m.fracao * 100);
  switch (m.situacao) {
    case "folga":
      return {
        titulo: fechou ? "Fechou no azul" : "No azul",
        frase: `${fechou ? "Sobraram" : "Devem sobrar"} ${pct}% do que ${fechou ? "entrou" : "entra"}.`,
      };
    case "apertado":
      return {
        titulo: fechou ? "Fechou apertado" : "Mês apertado",
        frase: `${fechou ? "Sobrou" : "Deve sobrar"} só ${pct}% do que ${fechou ? "entrou" : "entra"}: pouca folga para um imprevisto.`,
      };
    case "negativo":
      return {
        titulo: fechou ? "Fechou no vermelho" : "No vermelho",
        frase: fechou ? "Saiu mais do que entrou." : "As contas passam do que entra.",
      };
    case "sem_renda":
      return temRenda
        ? { titulo: "Nada previsto para entrar", frase: "Nenhuma entrada da sua renda cai neste mês." }
        : { titulo: "Sem renda cadastrada", frase: "Cadastre o que entra no mês para ver se ele fecha no azul." };
  }
}
