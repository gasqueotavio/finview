export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      aceites_termos: {
        Row: {
          aceito_em: string
          id: string
          origem: string
          politica_versao: string
          termos_versao: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aceito_em?: string
          id?: string
          origem: string
          politica_versao: string
          termos_versao: string
          user_id?: string
        }
        Update: {
          aceito_em?: string
          id?: string
          origem?: string
          politica_versao?: string
          termos_versao?: string
          user_id?: string
        }
        Relationships: []
      }
      administradores: {
        Row: {
          criado_em: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          user_id: string
        }
        Update: {
          criado_em?: string
          user_id?: string
        }
        Relationships: []
      }
      agenda_links: {
        Row: {
          criado_em: string
          token_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          token_hash: string
          user_id?: string
        }
        Update: {
          criado_em?: string
          token_hash?: string
          user_id?: string
        }
        Relationships: []
      }
      arquivos_para_apagar: {
        Row: {
          caminho: string
          criado_em: string
        }
        ComputedFields: never
        Insert: {
          caminho: string
          criado_em?: string
        }
        Update: {
          caminho?: string
          criado_em?: string
        }
        Relationships: []
      }
      auditoria_admin: {
        Row: {
          acao: string
          admin_id: string | null
          alvo_id: string
          id: number
          motivo: string
          quando: string
        }
        ComputedFields: never
        Insert: {
          acao: string
          admin_id?: string | null
          alvo_id: string
          id?: never
          motivo: string
          quando?: string
        }
        Update: {
          acao?: string
          admin_id?: string | null
          alvo_id?: string
          id?: never
          motivo?: string
          quando?: string
        }
        Relationships: []
      }
      cartoes: {
        Row: {
          arquivado: boolean
          atualizado_em: string
          cor: string
          criado_em: string
          dia_fechamento: number
          dia_vencimento: number
          id: string
          nome_enc: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          arquivado?: boolean
          atualizado_em?: string
          cor?: string
          criado_em?: string
          dia_fechamento: number
          dia_vencimento: number
          id?: string
          nome_enc: string
          user_id?: string
        }
        Update: {
          arquivado?: boolean
          atualizado_em?: string
          cor?: string
          criado_em?: string
          dia_fechamento?: number
          dia_vencimento?: number
          id?: string
          nome_enc?: string
          user_id?: string
        }
        Relationships: []
      }
      categorias: {
        Row: {
          arquivada: boolean
          atualizado_em: string
          chave: string | null
          cor: string
          criado_em: string
          icone: string | null
          id: string
          nome_enc: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          arquivada?: boolean
          atualizado_em?: string
          chave?: string | null
          cor?: string
          criado_em?: string
          icone?: string | null
          id?: string
          nome_enc: string
          user_id?: string
        }
        Update: {
          arquivada?: boolean
          atualizado_em?: string
          chave?: string | null
          cor?: string
          criado_em?: string
          icone?: string | null
          id?: string
          nome_enc?: string
          user_id?: string
        }
        Relationships: []
      }
      codigos_recuperacao: {
        Row: {
          criado_em: string
          hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          hash: string
          user_id?: string
        }
        Update: {
          criado_em?: string
          hash?: string
          user_id?: string
        }
        Relationships: []
      }
      compromissos: {
        Row: {
          atualizado_em: string
          cartao_id: string | null
          categoria_id: string | null
          criado_em: string
          data_cobranca: string | null
          data_vencimento_inicial: string
          descricao_enc: string
          encerrado_em: string | null
          frequencia: Database["public"]["Enums"]["frequencia"]
          id: string
          modelo_enc: string | null
          observacao_enc: string | null
          parcelas_por_ano: number | null
          primeira_parcela: number
          saldo_informado: number | null
          saldo_informado_em: string | null
          status: Database["public"]["Enums"]["status_compromisso"]
          taxa_estimada: boolean
          taxa_juros_mensal: number | null
          tipo: Database["public"]["Enums"]["tipo_compromisso"]
          total_parcelas: number | null
          user_id: string
          valor_anual: number | null
          valor_parcela: number
          valor_variavel: boolean
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          cartao_id?: string | null
          categoria_id?: string | null
          criado_em?: string
          data_cobranca?: string | null
          data_vencimento_inicial: string
          descricao_enc: string
          encerrado_em?: string | null
          frequencia?: Database["public"]["Enums"]["frequencia"]
          id?: string
          modelo_enc?: string | null
          observacao_enc?: string | null
          parcelas_por_ano?: number | null
          primeira_parcela?: number
          saldo_informado?: number | null
          saldo_informado_em?: string | null
          status?: Database["public"]["Enums"]["status_compromisso"]
          taxa_estimada?: boolean
          taxa_juros_mensal?: number | null
          tipo: Database["public"]["Enums"]["tipo_compromisso"]
          total_parcelas?: number | null
          user_id?: string
          valor_anual?: number | null
          valor_parcela: number
          valor_variavel?: boolean
        }
        Update: {
          atualizado_em?: string
          cartao_id?: string | null
          categoria_id?: string | null
          criado_em?: string
          data_cobranca?: string | null
          data_vencimento_inicial?: string
          descricao_enc?: string
          encerrado_em?: string | null
          frequencia?: Database["public"]["Enums"]["frequencia"]
          id?: string
          modelo_enc?: string | null
          observacao_enc?: string | null
          parcelas_por_ano?: number | null
          primeira_parcela?: number
          saldo_informado?: number | null
          saldo_informado_em?: string | null
          status?: Database["public"]["Enums"]["status_compromisso"]
          taxa_estimada?: boolean
          taxa_juros_mensal?: number | null
          tipo?: Database["public"]["Enums"]["tipo_compromisso"]
          total_parcelas?: number | null
          user_id?: string
          valor_anual?: number | null
          valor_parcela?: number
          valor_variavel?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "compromissos_cartao_fkey"
            columns: ["cartao_id", "user_id"]
            isOneToOne: false
            referencedRelation: "cartoes"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "compromissos_categoria_id_user_id_fkey"
            columns: ["categoria_id", "user_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      comprovantes: {
        Row: {
          caminho: string
          criado_em: string
          id: string
          lancamento_id: string
          nome_enc: string
          tamanho: number
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          caminho: string
          criado_em?: string
          id?: string
          lancamento_id: string
          nome_enc: string
          tamanho: number
          tipo: string
          user_id?: string
        }
        Update: {
          caminho?: string
          criado_em?: string
          id?: string
          lancamento_id?: string
          nome_enc?: string
          tamanho?: number
          tipo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comprovantes_lancamento_id_user_id_fkey"
            columns: ["lancamento_id", "user_id"]
            isOneToOne: false
            referencedRelation: "lancamentos"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "comprovantes_lancamento_id_user_id_fkey"
            columns: ["lancamento_id", "user_id"]
            isOneToOne: false
            referencedRelation: "vw_lancamentos"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      eventos_seguranca: {
        Row: {
          id: number
          quando: string
          tipo: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          id?: never
          quando?: string
          tipo: string
          user_id?: string | null
        }
        Update: {
          id?: never
          quando?: string
          tipo?: string
          user_id?: string | null
        }
        Relationships: []
      }
      ia_consentimentos: {
        Row: {
          aceito_em: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          aceito_em?: string
          user_id?: string
        }
        Update: {
          aceito_em?: string
          user_id?: string
        }
        Relationships: []
      }
      ia_uso: {
        Row: {
          dia: string
          leituras: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          dia: string
          leituras?: number
          user_id: string
        }
        Update: {
          dia?: string
          leituras?: number
          user_id?: string
        }
        Relationships: []
      }
      lancamentos: {
        Row: {
          ajuste_fatura: boolean
          ano_referencia: number | null
          atualizado_em: string
          cartao_id: string | null
          categoria_id: string | null
          codigo_pagamento_enc: string | null
          compromisso_id: string | null
          criado_em: string
          data_compra: string | null
          data_pagamento: string | null
          data_vencimento: string
          descricao_enc: string
          id: string
          numero_parcela: number | null
          observacao_enc: string | null
          status: Database["public"]["Enums"]["status_lancamento"]
          tipo: Database["public"]["Enums"]["tipo_lancamento"]
          user_id: string
          valor: number
          valor_estimado: boolean
          valor_pago: number | null
        }
        ComputedFields: never
        Insert: {
          ajuste_fatura?: boolean
          ano_referencia?: number | null
          atualizado_em?: string
          cartao_id?: string | null
          categoria_id?: string | null
          codigo_pagamento_enc?: string | null
          compromisso_id?: string | null
          criado_em?: string
          data_compra?: string | null
          data_pagamento?: string | null
          data_vencimento: string
          descricao_enc: string
          id?: string
          numero_parcela?: number | null
          observacao_enc?: string | null
          status?: Database["public"]["Enums"]["status_lancamento"]
          tipo?: Database["public"]["Enums"]["tipo_lancamento"]
          user_id?: string
          valor: number
          valor_estimado?: boolean
          valor_pago?: number | null
        }
        Update: {
          ajuste_fatura?: boolean
          ano_referencia?: number | null
          atualizado_em?: string
          cartao_id?: string | null
          categoria_id?: string | null
          codigo_pagamento_enc?: string | null
          compromisso_id?: string | null
          criado_em?: string
          data_compra?: string | null
          data_pagamento?: string | null
          data_vencimento?: string
          descricao_enc?: string
          id?: string
          numero_parcela?: number | null
          observacao_enc?: string | null
          status?: Database["public"]["Enums"]["status_lancamento"]
          tipo?: Database["public"]["Enums"]["tipo_lancamento"]
          user_id?: string
          valor?: number
          valor_estimado?: boolean
          valor_pago?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "lancamentos_cartao_fkey"
            columns: ["cartao_id", "user_id"]
            isOneToOne: false
            referencedRelation: "cartoes"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "lancamentos_categoria_id_user_id_fkey"
            columns: ["categoria_id", "user_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "lancamentos_compromisso_id_user_id_fkey"
            columns: ["compromisso_id", "user_id"]
            isOneToOne: false
            referencedRelation: "compromissos"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "lancamentos_compromisso_id_user_id_fkey"
            columns: ["compromisso_id", "user_id"]
            isOneToOne: false
            referencedRelation: "vw_compromissos_resumo"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      monitor_erros: {
        Row: {
          ambiente: string
          digest: string | null
          id: number
          mensagem: string
          origem: string
          quando: string
          rota: string | null
        }
        ComputedFields: never
        Insert: {
          ambiente?: string
          digest?: string | null
          id?: never
          mensagem: string
          origem: string
          quando?: string
          rota?: string | null
        }
        Update: {
          ambiente?: string
          digest?: string | null
          id?: never
          mensagem?: string
          origem?: string
          quando?: string
          rota?: string | null
        }
        Relationships: []
      }
      monitor_execucoes: {
        Row: {
          detalhe: string | null
          fim: string | null
          id: number
          inicio: string
          ok: boolean | null
          tarefa: string
        }
        ComputedFields: never
        Insert: {
          detalhe?: string | null
          fim?: string | null
          id?: never
          inicio?: string
          ok?: boolean | null
          tarefa: string
        }
        Update: {
          detalhe?: string | null
          fim?: string | null
          id?: never
          inicio?: string
          ok?: boolean | null
          tarefa?: string
        }
        Relationships: []
      }
      notificacao_preferencias: {
        Row: {
          atrasadas: boolean
          atualizado_em: string
          mostrar_detalhes: boolean
          no_dia: boolean
          tres_dias_antes: boolean
          um_dia_antes: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atrasadas?: boolean
          atualizado_em?: string
          mostrar_detalhes?: boolean
          no_dia?: boolean
          tres_dias_antes?: boolean
          um_dia_antes?: boolean
          user_id?: string
        }
        Update: {
          atrasadas?: boolean
          atualizado_em?: string
          mostrar_detalhes?: boolean
          no_dia?: boolean
          tres_dias_antes?: boolean
          um_dia_antes?: boolean
          user_id?: string
        }
        Relationships: []
      }
      notificacoes_enviadas: {
        Row: {
          dia: string
          lancamento_id: string
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          dia: string
          lancamento_id: string
          tipo: string
          user_id: string
        }
        Update: {
          dia?: string
          lancamento_id?: string
          tipo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notificacoes_enviadas_lancamento_id_fkey"
            columns: ["lancamento_id"]
            isOneToOne: false
            referencedRelation: "lancamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notificacoes_enviadas_lancamento_id_fkey"
            columns: ["lancamento_id"]
            isOneToOne: false
            referencedRelation: "vw_lancamentos"
            referencedColumns: ["id"]
          },
        ]
      }
      perfis: {
        Row: {
          atualizado_em: string
          criado_em: string
          moeda: string
          onboarding_concluido_em: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          moeda?: string
          onboarding_concluido_em?: string | null
          user_id?: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          moeda?: string
          onboarding_concluido_em?: string | null
          user_id?: string
        }
        Relationships: []
      }
      push_inscricoes: {
        Row: {
          auth: string
          criado_em: string
          dispositivo: string | null
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          criado_em?: string
          dispositivo?: string | null
          endpoint: string
          id?: string
          p256dh: string
          user_id?: string
        }
        Update: {
          auth?: string
          criado_em?: string
          dispositivo?: string | null
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      recebimentos: {
        Row: {
          atualizado_em: string
          competencia: string
          criado_em: string
          data_prevista: string
          data_recebimento: string | null
          descricao_enc: string
          id: string
          renda_id: string | null
          user_id: string
          valor: number
          valor_estimado: boolean
          valor_recebido: number | null
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          competencia: string
          criado_em?: string
          data_prevista: string
          data_recebimento?: string | null
          descricao_enc: string
          id?: string
          renda_id?: string | null
          user_id?: string
          valor: number
          valor_estimado?: boolean
          valor_recebido?: number | null
        }
        Update: {
          atualizado_em?: string
          competencia?: string
          criado_em?: string
          data_prevista?: string
          data_recebimento?: string | null
          descricao_enc?: string
          id?: string
          renda_id?: string | null
          user_id?: string
          valor?: number
          valor_estimado?: boolean
          valor_recebido?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "recebimentos_renda_id_user_id_fkey"
            columns: ["renda_id", "user_id"]
            isOneToOne: false
            referencedRelation: "rendas"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      rendas: {
        Row: {
          atualizado_em: string
          criado_em: string
          descricao_enc: string
          dia_recebimento: number
          encerrada_em: string | null
          id: string
          inicio: string
          user_id: string
          valor: number
          valor_variavel: boolean
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          descricao_enc: string
          dia_recebimento: number
          encerrada_em?: string | null
          id?: string
          inicio: string
          user_id?: string
          valor: number
          valor_variavel?: boolean
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          descricao_enc?: string
          dia_recebimento?: number
          encerrada_em?: string | null
          id?: string
          inicio?: string
          user_id?: string
          valor?: number
          valor_variavel?: boolean
        }
        Relationships: []
      }
    }
    Views: {
      vw_compromissos_resumo: {
        Row: {
          atualizado_em: string | null
          cartao_id: string | null
          categoria_id: string | null
          criado_em: string | null
          data_cobranca: string | null
          data_vencimento_inicial: string | null
          descricao_enc: string | null
          encerrado_em: string | null
          frequencia: Database["public"]["Enums"]["frequencia"] | null
          id: string | null
          modelo_enc: string | null
          observacao_enc: string | null
          parcelas_atrasadas: number | null
          parcelas_pagas: number | null
          parcelas_pendentes: number | null
          parcelas_por_ano: number | null
          primeira_parcela: number | null
          proximo_vencimento: string | null
          saldo_devedor: number | null
          saldo_informado: number | null
          saldo_informado_em: string | null
          status: Database["public"]["Enums"]["status_compromisso"] | null
          taxa_estimada: boolean | null
          taxa_juros_mensal: number | null
          tipo: Database["public"]["Enums"]["tipo_compromisso"] | null
          total_pago: number | null
          total_parcelas: number | null
          user_id: string | null
          valor_anual: number | null
          valor_parcela: number | null
          valor_variavel: boolean | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "compromissos_cartao_fkey"
            columns: ["cartao_id", "user_id"]
            isOneToOne: false
            referencedRelation: "cartoes"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "compromissos_categoria_id_user_id_fkey"
            columns: ["categoria_id", "user_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      vw_lancamentos: {
        Row: {
          ajuste_fatura: boolean | null
          ano_referencia: number | null
          atualizado_em: string | null
          cartao_id: string | null
          categoria_id: string | null
          codigo_pagamento_enc: string | null
          compromisso_id: string | null
          criado_em: string | null
          data_compra: string | null
          data_pagamento: string | null
          data_vencimento: string | null
          descricao_enc: string | null
          id: string | null
          numero_parcela: number | null
          observacao_enc: string | null
          situacao: string | null
          status: Database["public"]["Enums"]["status_lancamento"] | null
          tipo: Database["public"]["Enums"]["tipo_lancamento"] | null
          user_id: string | null
          valor: number | null
          valor_estimado: boolean | null
          valor_pago: number | null
        }
        ComputedFields: never
        Insert: {
          ajuste_fatura?: boolean | null
          ano_referencia?: number | null
          atualizado_em?: string | null
          cartao_id?: string | null
          categoria_id?: string | null
          codigo_pagamento_enc?: string | null
          compromisso_id?: string | null
          criado_em?: string | null
          data_compra?: string | null
          data_pagamento?: string | null
          data_vencimento?: string | null
          descricao_enc?: string | null
          id?: string | null
          numero_parcela?: number | null
          observacao_enc?: string | null
          situacao?: never
          status?: Database["public"]["Enums"]["status_lancamento"] | null
          tipo?: Database["public"]["Enums"]["tipo_lancamento"] | null
          user_id?: string | null
          valor?: number | null
          valor_estimado?: boolean | null
          valor_pago?: number | null
        }
        Update: {
          ajuste_fatura?: boolean | null
          ano_referencia?: number | null
          atualizado_em?: string | null
          cartao_id?: string | null
          categoria_id?: string | null
          codigo_pagamento_enc?: string | null
          compromisso_id?: string | null
          criado_em?: string | null
          data_compra?: string | null
          data_pagamento?: string | null
          data_vencimento?: string | null
          descricao_enc?: string | null
          id?: string | null
          numero_parcela?: number | null
          observacao_enc?: string | null
          situacao?: never
          status?: Database["public"]["Enums"]["status_lancamento"] | null
          tipo?: Database["public"]["Enums"]["tipo_lancamento"] | null
          user_id?: string | null
          valor?: number | null
          valor_estimado?: boolean | null
          valor_pago?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "lancamentos_cartao_fkey"
            columns: ["cartao_id", "user_id"]
            isOneToOne: false
            referencedRelation: "cartoes"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "lancamentos_categoria_id_user_id_fkey"
            columns: ["categoria_id", "user_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "lancamentos_compromisso_id_user_id_fkey"
            columns: ["compromisso_id", "user_id"]
            isOneToOne: false
            referencedRelation: "compromissos"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "lancamentos_compromisso_id_user_id_fkey"
            columns: ["compromisso_id", "user_id"]
            isOneToOne: false
            referencedRelation: "vw_compromissos_resumo"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      vw_resumo_mensal: {
        Row: {
          mes: string | null
          total_atrasado: number | null
          total_pago: number | null
          total_pendente: number | null
          total_previsto: number | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      admin_auditoria: {
        Args: { p_limite?: number }
        Returns: {
          acao: string
          admin_email: string
          alvo_email: string
          alvo_id: string
          id: number
          motivo: string
          quando: string
        }[]
      }
      admin_bloquear: {
        Args: { p_motivo: string; p_user: string }
        Returns: undefined
      }
      admin_cadastros_por_dia: {
        Args: { p_dias?: number }
        Returns: {
          cadastros: number
          dia: string
        }[]
      }
      admin_desbloquear: {
        Args: { p_motivo: string; p_user: string }
        Returns: undefined
      }
      admin_desligar_duas_etapas: {
        Args: { p_motivo: string; p_user: string }
        Returns: undefined
      }
      admin_encerrar_sessoes: {
        Args: { p_motivo: string; p_user: string }
        Returns: undefined
      }
      admin_eventos: {
        Args: { p_limite?: number; p_tipo?: string; p_user?: string }
        Returns: {
          email: string
          id: number
          quando: string
          tipo: string
          user_id: string
        }[]
      }
      admin_excluir_conta: {
        Args: { p_motivo: string; p_user: string }
        Returns: undefined
      }
      admin_ok: { Args: Record<PropertyKey, never>; Returns: boolean }
      admin_registrar_acao: {
        Args: { p_acao: string; p_motivo: string; p_user: string }
        Returns: string
      }
      admin_resumo: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_saude: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_usuarios: {
        Args: { p_busca?: string; p_limite?: number; p_pagina?: number }
        Returns: {
          administrador: boolean
          bloqueado_ate: string
          boas_vindas_feitas: boolean
          criado_em: string
          duas_etapas: boolean
          email: string
          email_confirmado: boolean
          id: string
          leituras_ia_30_dias: number
          provedores: string[]
          sessoes_ativas: number
          total: number
          ultimo_acesso: string
        }[]
      }
      cancelar_compromisso: {
        Args: { p_compromisso_id: string; p_data?: string }
        Returns: undefined
      }
      consumir_leitura_ia: { Args: Record<PropertyKey, never>; Returns: number }
      definir_cartao_compromisso: {
        Args: {
          p_a_partir?: string
          p_cartao_id: string
          p_compromisso_id: string
          p_novo_inicio?: string
        }
        Returns: number
      }
      desfazer_fatura: {
        Args: { p_cartao_id: string; p_vencimento: string }
        Returns: undefined
      }
      desfazer_pagamento: {
        Args: { p_lancamento_id: string }
        Returns: undefined
      }
      devolver_leitura_ia: { Args: { p_user_id: string }; Returns: undefined }
      dia_no_mes: { Args: { p_dia: number; p_mes: string }; Returns: string }
      editar_compromisso: {
        Args: {
          p_a_partir?: string
          p_categoria_id?: string
          p_compromisso_id: string
          p_descricao_enc: string
          p_observacao_enc?: string
          p_valor_parcela: number
          p_valor_variavel: boolean
        }
        Returns: undefined
      }
      editar_renda: {
        Args: {
          p_descricao_enc: string
          p_dia: number
          p_renda_id: string
          p_valor: number
          p_valor_variavel: boolean
        }
        Returns: undefined
      }
      encerrar_renda: {
        Args: { p_data?: string; p_renda_id: string }
        Returns: undefined
      }
      excluir_minha_conta: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      exigir_admin: { Args: Record<PropertyKey, never>; Returns: undefined }
      feed_agenda: {
        Args: { p_token_hash: string }
        Returns: {
          cartao_id: string
          cartao_nome_enc: string
          data_vencimento: string
          descricao_enc: string
          lancamento_id: string
          status: Database["public"]["Enums"]["status_lancamento"]
          user_id: string
          valor: number
          valor_estimado: boolean
          valor_pago: number
        }[]
      }
      gerar_lancamentos: {
        Args: { p_compromisso_id: string; p_horizonte?: string }
        Returns: number
      }
      gerar_lancamentos_recorrentes: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      gerar_recebimentos: {
        Args: { p_horizonte?: string; p_renda_id: string }
        Returns: number
      }
      gerar_recebimentos_recorrentes: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      hoje_brasilia: { Args: Record<PropertyKey, never>; Returns: string }
      inserir_parcelas_do_ano: {
        Args: {
          p_ano: number
          p_compromisso_id: string
          p_estimado: boolean
          p_parcelas: number
          p_primeiro: string
          p_valor_total: number
        }
        Returns: number
      }
      limpar_eventos_antigos: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      meses_da_frequencia: {
        Args: { f: Database["public"]["Enums"]["frequencia"] }
        Returns: number
      }
      moeda_da_agenda: { Args: { p_token_hash: string }; Returns: string }
      monitor_tarefas_agendadas: {
        Args: Record<PropertyKey, never>
        Returns: {
          agenda: string
          ativa: boolean
          falhas_7_dias: number
          tarefa: string
          ultima_execucao: string
          ultima_mensagem: string
          ultimo_status: string
        }[]
      }
      notificacoes_do_dia: {
        Args: { p_hoje: string }
        Returns: {
          cartao_id: string
          cartao_nome_enc: string
          data_vencimento: string
          descricao_enc: string
          lancamento_id: string
          mostrar_detalhes: boolean
          tipo: string
          user_id: string
          valor: number
          valor_estimado: boolean
        }[]
      }
      pagar_fatura: {
        Args: {
          p_cartao_id: string
          p_data: string
          p_descricao_ajuste_enc?: string
          p_descricao_credito_enc?: string
          p_valor_pago?: number
          p_vencimento: string
        }
        Returns: number
      }
      pagar_lancamento: {
        Args: { p_data: string; p_lancamento_id: string; p_valor_pago: number }
        Returns: undefined
      }
      quitar_compromisso: {
        Args: {
          p_compromisso_id: string
          p_data: string
          p_descricao_enc: string
          p_valor: number
          p_vencimento_cartao?: string
        }
        Returns: string
      }
      registrar_evento_painel: { Args: { p_tipo: string }; Returns: undefined }
      registrar_evento_seguranca: {
        Args: { p_email?: string; p_tipo: string; p_user?: string }
        Returns: undefined
      }
      registrar_push: {
        Args: {
          p_auth: string
          p_dispositivo?: string
          p_endpoint: string
          p_p256dh: string
        }
        Returns: undefined
      }
      replanejar_ano: {
        Args: {
          p_ano: number
          p_compromisso_id: string
          p_parcelas: number
          p_primeiro_vencimento: string
          p_valor_total: number
        }
        Returns: number
      }
      saldo_devedor_atual: {
        Args: { p_compromisso_id: string }
        Returns: number
      }
      segundo_fator_ok: { Args: Record<PropertyKey, never>; Returns: boolean }
      sou_administrador: { Args: Record<PropertyKey, never>; Returns: boolean }
      usar_codigo_recuperacao: { Args: { p_hash: string }; Returns: boolean }
      valor_da_parcela: {
        Args: { p_numero: number; p_parcelas: number; p_total: number }
        Returns: number
      }
    }
    Enums: {
      frequencia: "mensal" | "bimestral" | "trimestral" | "semestral" | "anual"
      status_compromisso: "ativo" | "quitado" | "cancelado"
      status_lancamento: "pendente" | "pago" | "cancelado"
      tipo_compromisso:
        | "financiamento"
        | "emprestimo"
        | "parcelamento"
        | "consorcio"
        | "assinatura"
        | "fixo"
        | "anual"
      tipo_lancamento: "avulso" | "parcela" | "quitacao"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      frequencia: ["mensal", "bimestral", "trimestral", "semestral", "anual"],
      status_compromisso: ["ativo", "quitado", "cancelado"],
      status_lancamento: ["pendente", "pago", "cancelado"],
      tipo_compromisso: [
        "financiamento",
        "emprestimo",
        "parcelamento",
        "consorcio",
        "assinatura",
        "fixo",
        "anual",
      ],
      tipo_lancamento: ["avulso", "parcela", "quitacao"],
    },
  },
} as const
