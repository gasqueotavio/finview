// Conferência dos dígitos verificadores do código de pagamento, para pegar um número digitado
// ou lido errado antes de a pessoa tentar pagar. Na dúvida, aceita: só recusa quando a conta
// com certeza não fecha.

/** Módulo 10 (Febraban): pesos 2 e 1 da direita para a esquerda, somando os algarismos do produto. */
function modulo10(numeros: string) {
  let soma = 0;
  let peso = 2;
  for (let i = numeros.length - 1; i >= 0; i--) {
    const produto = Number(numeros[i]) * peso;
    soma += produto > 9 ? produto - 9 : produto;
    peso = peso === 2 ? 1 : 2;
  }
  return (10 - (soma % 10)) % 10;
}

/** Soma com pesos de 2 a 9 da direita para a esquerda (base do módulo 11). */
function somaModulo11(numeros: string) {
  let soma = 0;
  let peso = 2;
  for (let i = numeros.length - 1; i >= 0; i--) {
    soma += Number(numeros[i]) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  return soma;
}

/** DV geral do código de barras do boleto bancário: 0, 10 e 11 viram 1. */
function modulo11Boleto(numeros: string) {
  const dv = 11 - (somaModulo11(numeros) % 11);
  return dv === 0 || dv === 10 || dv === 11 ? 1 : dv;
}

/** Módulo 11 da arrecadação (contas de consumo e tributos): resto 0 ou 1 dá 0. */
function modulo11Arrecadacao(numeros: string) {
  const resto = somaModulo11(numeros) % 11;
  return resto === 0 || resto === 1 ? 0 : 11 - resto;
}

/** Arrecadação: o 3º dígito diz o módulo (6 ou 7 → 10; 8 ou 9 → 11). Outro valor: não dá para conferir. */
function moduloDaArrecadacao(codigo: string): ((n: string) => number) | null {
  if (codigo[2] === "6" || codigo[2] === "7") return modulo10;
  if (codigo[2] === "8" || codigo[2] === "9") return modulo11Arrecadacao;
  return null;
}

function boletoBancarioCodigoDeBarras(barras: string) {
  return modulo11Boleto(barras.slice(0, 4) + barras.slice(5)) === Number(barras[4]);
}

function boletoBancarioLinha(linha: string) {
  const campos: [number, number][] = [
    [0, 9],
    [10, 20],
    [21, 31],
  ];
  for (const [inicio, fim] of campos) {
    if (modulo10(linha.slice(inicio, fim)) !== Number(linha[fim])) return false;
  }
  const barras = linha.slice(0, 4) + linha[32] + linha.slice(33, 47) + linha.slice(4, 9) + linha.slice(10, 20) + linha.slice(21, 31);
  return boletoBancarioCodigoDeBarras(barras);
}

function arrecadacaoLinha(linha: string) {
  const modulo = moduloDaArrecadacao(linha);
  if (!modulo) return true;
  for (let bloco = 0; bloco < 4; bloco++) {
    const inicio = bloco * 12;
    if (modulo(linha.slice(inicio, inicio + 11)) !== Number(linha[inicio + 11])) return false;
  }
  return true;
}

function arrecadacaoCodigoDeBarras(barras: string) {
  const modulo = moduloDaArrecadacao(barras);
  if (!modulo) return true;
  return modulo(barras.slice(0, 3) + barras.slice(4)) === Number(barras[3]);
}

/** CRC16-CCITT (polinômio 0x1021, início 0xFFFF), o do Pix copia e cola. */
function crc16(bytes: Iterable<number>) {
  let crc = 0xffff;
  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function pixCopiaECola(codigo: string) {
  // O CRC é o último campo: "6304" + 4 caracteres hexadecimais, calculado sobre tudo até o "6304".
  const fim = /6304([0-9A-Fa-f]{4})$/.exec(codigo);
  if (!fim) return false;
  const conteudo = codigo.slice(0, -4);
  const esperado = fim[1].toUpperCase();
  // Nomes com acento: a maioria dos bancos calcula sobre os bytes em UTF-8, alguns sobre os
  // caracteres. Aceita qualquer um dos dois para não recusar um código que o banco aceita.
  if (crc16(new TextEncoder().encode(conteudo)) === esperado) return true;
  return crc16(Array.from(conteudo, (c) => c.charCodeAt(0) & 0xff)) === esperado;
}

/**
 * Confere os dígitos verificadores de um código já no formato certo: linha digitável (47 ou 48
 * números), código de barras (44) ou Pix copia e cola. Devolve false só quando a conta não fecha.
 */
export function digitosConferem(codigo: string) {
  if (!/^\d+$/.test(codigo)) return pixCopiaECola(codigo);
  if (codigo.length === 47) return boletoBancarioLinha(codigo);
  if (codigo.length === 48) return codigo[0] === "8" ? arrecadacaoLinha(codigo) : true;
  if (codigo.length === 44) return codigo[0] === "8" ? arrecadacaoCodigoDeBarras(codigo) : boletoBancarioCodigoDeBarras(codigo);
  return true;
}
