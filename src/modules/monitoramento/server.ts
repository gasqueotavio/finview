import "server-only";

export { avisarDonoSeHouverProblema, obterSaude } from "./dados";
export type { ErroRegistrado, Saude } from "./dados";
export { limparRegistrosAntigos, registrarErro, registrarEventoSeguranca, registrarExecucao } from "./registro";
export type { TipoEventoSeguranca } from "./registro";
