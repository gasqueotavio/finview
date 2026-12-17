// O que as funções admin_* do banco devolvem (migration 29 do FinView).

export type Resumo = {
  contas: number;
  novas_7_dias: number;
  novas_30_dias: number;
  ativas_7_dias: number;
  ativas_30_dias: number;
  com_duas_etapas: number;
  bloqueadas: number;
  boas_vindas_feitas: number;
  leituras_ia_hoje: number;
  leituras_ia_30_dias: number;
  erros_24h: number;
  logins_falhos_24h: number;
};

export type CadastrosDoDia = { dia: string; cadastros: number };

export type Conta = {
  id: string;
  email: string | null;
  criado_em: string;
  ultimo_acesso: string | null;
  email_confirmado: boolean;
  provedores: string[];
  duas_etapas: boolean;
  bloqueado_ate: string | null;
  sessoes_ativas: number;
  leituras_ia_30_dias: number;
  boas_vindas_feitas: boolean;
  administrador: boolean;
  total: number;
};

export type Evento = { id: number; quando: string; tipo: string; user_id: string | null; email: string | null };

export type RegistroAuditoria = {
  id: number;
  quando: string;
  admin_email: string | null;
  acao: string;
  alvo_id: string;
  alvo_email: string | null;
  motivo: string;
};

export type Saude = {
  cron: {
    tarefa: string;
    agenda: string;
    ativa: boolean;
    ultima_execucao: string | null;
    ultimo_status: string | null;
    ultima_mensagem: string | null;
    falhas_7_dias: number;
  }[];
  execucoes: { tarefa: string; inicio: string; fim: string | null; ok: boolean | null; detalhe: string | null }[];
  erros: { quando: string; origem: string; rota: string | null; digest: string | null; mensagem: string; ambiente: string }[];
};
