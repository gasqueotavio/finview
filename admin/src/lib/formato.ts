// Datas no horário de Brasília, como no FinView.

const FUSO = "America/Sao_Paulo";

const dataHora = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, dateStyle: "short", timeStyle: "short" });
const soData = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, dateStyle: "short" });
const diaCurto = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "2-digit", month: "2-digit" });

export const formatarDataHora = (iso: string | null | undefined) => (iso ? dataHora.format(new Date(iso)) : "—");
export const formatarData = (iso: string | null | undefined) => (iso ? soData.format(new Date(iso)) : "—");
/** "2026-12-17" (data sem hora) → "17/12". */
export const formatarDia = (dia: string) => diaCurto.format(new Date(`${dia}T00:00:00Z`));

export const numero = (n: number) => n.toLocaleString("pt-BR");

/** "há 3 dias", "há 2 h", "agora". */
export function haQuanto(iso: string | null | undefined, agora = Date.now()) {
  if (!iso) return "nunca";
  const minutos = Math.round((agora - new Date(iso).getTime()) / 60_000);
  if (minutos < 1) return "agora";
  if (minutos < 60) return `há ${minutos} min`;
  const horas = Math.round(minutos / 60);
  if (horas < 24) return `há ${horas} h`;
  const dias = Math.round(horas / 24);
  return dias === 1 ? "há 1 dia" : `há ${dias} dias`;
}

export const NOMES_EVENTO: Record<string, string> = {
  cadastro: "Cadastro",
  login: "Login com senha",
  login_google: "Login com Google",
  login_falhou: "Login recusado",
  codigo_falhou: "Código recusado",
  codigo_recuperacao_usado: "Usou o código de recuperação",
  senha_trocada: "Trocou a senha",
  duas_etapas_ativada: "Ativou duas etapas",
  duas_etapas_desativada: "Desativou duas etapas",
  dados_exportados: "Baixou os dados",
  conta_excluida: "Excluiu a conta",
  painel_entrou: "Entrou no painel",
  painel_codigo_falhou: "Código recusado no painel",
  painel_recusado: "Acesso ao painel recusado",
};

export const EVENTOS_DE_ALERTA = new Set([
  "login_falhou",
  "codigo_falhou",
  "codigo_recuperacao_usado",
  "duas_etapas_desativada",
  "painel_codigo_falhou",
  "painel_recusado",
]);

export const NOMES_ACAO: Record<string, string> = {
  desligar_duas_etapas: "Desligou duas etapas",
  bloquear: "Bloqueou",
  desbloquear: "Desbloqueou",
  encerrar_sessoes: "Encerrou as sessões",
  excluir_conta: "Excluiu a conta",
};
