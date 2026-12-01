import "server-only";

export { avisarDonoSeHouverProblema, obterSaude } from "./dados";
export type { ErroRegistrado, Saude } from "./dados";
export { limparRegistrosAntigos, registrarErro, registrarExecucao } from "./registro";
