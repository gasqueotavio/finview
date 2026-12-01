import "server-only";
import { validarArquivo as validar } from "@/shared/arquivo";

// A detecção de tipo fica em @/shared/arquivo (os comprovantes usam a mesma).
export { TIPOS_ACEITOS, detectarTipo, type ArquivoValidado, type TipoAceito } from "@/shared/arquivo";

export const TAMANHO_MAXIMO = 5 * 1024 * 1024; // 5 MB

export const validarArquivo = (bytes: Uint8Array) => validar(bytes, TAMANHO_MAXIMO);
