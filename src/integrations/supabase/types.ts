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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      acoes_avulsas: {
        Row: {
          area: string
          concluida: boolean
          created_at: string
          criado_por: string | null
          data_agendada: string | null
          descricao: string
          duracao_minutos: number | null
          esforco: number
          hora_inicio: string | null
          id: string
          impacto: number
          prazo: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          area: string
          concluida?: boolean
          created_at?: string
          criado_por?: string | null
          data_agendada?: string | null
          descricao: string
          duracao_minutos?: number | null
          esforco: number
          hora_inicio?: string | null
          id?: string
          impacto: number
          prazo?: string | null
          updated_at?: string
        }
        Update: {
          area?: string
          concluida?: boolean
          created_at?: string
          criado_por?: string | null
          data_agendada?: string | null
          descricao?: string
          duracao_minutos?: number | null
          esforco?: number
          hora_inicio?: string | null
          id?: string
          impacto?: number
          prazo?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      ai_execucoes: {
        Row: {
          created_at: string
          custo_estimado_usd: number
          erro: string | null
          id: string
          input_tokens: number
          meta_id: string | null
          model: string
          output_tokens: number
          provider: string
          recurso: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          custo_estimado_usd?: number
          erro?: string | null
          id?: string
          input_tokens?: number
          meta_id?: string | null
          model: string
          output_tokens?: number
          provider: string
          recurso: string
          status: string
          user_id: string
        }
        Update: {
          created_at?: string
          custo_estimado_usd?: number
          erro?: string | null
          id?: string
          input_tokens?: number
          meta_id?: string | null
          model?: string
          output_tokens?: number
          provider?: string
          recurso?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_execucoes_meta_id_fkey"
            columns: ["meta_id"]
            isOneToOne: false
            referencedRelation: "metas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_execucoes_meta_id_fkey"
            columns: ["meta_id"]
            isOneToOne: false
            referencedRelation: "metas_with_responsavel"
            referencedColumns: ["id"]
          },
        ]
      }
      api_keys_registry: {
        Row: {
          created_at: string | null
          id: string
          is_active: boolean | null
          label: string | null
          service_name: string
          updated_at: string | null
          user_id: string
          vault_secret_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          label?: string | null
          service_name: string
          updated_at?: string | null
          user_id: string
          vault_secret_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          label?: string | null
          service_name?: string
          updated_at?: string | null
          user_id?: string
          vault_secret_id?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          capacidade_diaria_minutos: number
          evolution_base_url: string | null
          evolution_configured: boolean
          evolution_instance: string | null
          gsheets_configured: boolean
          gsheets_url: string | null
          id: number
          slack_alerts_enabled: boolean
          slack_desvio_threshold: number
          slack_resumo_semanal: boolean
          slack_webhook_configured: boolean
          updated_at: string
          whatsapp_alerts_enabled: boolean
          whatsapp_destino: string | null
          whatsapp_desvio_threshold: number
          whatsapp_resumo_semanal: boolean
        }
        ComputedFields: never
        Insert: {
          capacidade_diaria_minutos?: number
          evolution_base_url?: string | null
          evolution_configured?: boolean
          evolution_instance?: string | null
          gsheets_configured?: boolean
          gsheets_url?: string | null
          id: number
          slack_alerts_enabled?: boolean
          slack_desvio_threshold?: number
          slack_resumo_semanal?: boolean
          slack_webhook_configured?: boolean
          updated_at?: string
          whatsapp_alerts_enabled?: boolean
          whatsapp_destino?: string | null
          whatsapp_desvio_threshold?: number
          whatsapp_resumo_semanal?: boolean
        }
        Update: {
          capacidade_diaria_minutos?: number
          evolution_base_url?: string | null
          evolution_configured?: boolean
          evolution_instance?: string | null
          gsheets_configured?: boolean
          gsheets_url?: string | null
          id?: number
          slack_alerts_enabled?: boolean
          slack_desvio_threshold?: number
          slack_resumo_semanal?: boolean
          slack_webhook_configured?: boolean
          updated_at?: string
          whatsapp_alerts_enabled?: boolean
          whatsapp_destino?: string | null
          whatsapp_desvio_threshold?: number
          whatsapp_resumo_semanal?: boolean
        }
        Relationships: []
      }
      app_user_connections: {
        Row: {
          connection_key_ciphertext: string
          connector_id: string
          created_at: string
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          connection_key_ciphertext: string
          connector_id: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          connection_key_ciphertext?: string
          connector_id?: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bloco_motivos: {
        Row: {
          created_at: string
          data: string
          id: string
          motivo: string
          observacao: string | null
          referencia: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data: string
          id?: string
          motivo: string
          observacao?: string | null
          referencia: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          data?: string
          id?: string
          motivo?: string
          observacao?: string | null
          referencia?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      coach_frases: {
        Row: {
          created_at: string
          data: string
          frase: string
          id: string
          primeiro_passo: string | null
          referencia: string
          tipo: string
          user_id: string
          versao_minima: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data: string
          frase: string
          id?: string
          primeiro_passo?: string | null
          referencia: string
          tipo: string
          user_id: string
          versao_minima?: string | null
        }
        Update: {
          created_at?: string
          data?: string
          frase?: string
          id?: string
          primeiro_passo?: string | null
          referencia?: string
          tipo?: string
          user_id?: string
          versao_minima?: string | null
        }
        Relationships: []
      }
      coach_perfil: {
        Row: {
          ativo: boolean
          contexto: string
          id: number
          limite_caracteres: number
          mapa_crencas: string
          perfil_vendas: string
          plano_evolucao: string
          plano_inicio: string | null
          regras: string
          tom: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          contexto?: string
          id: number
          limite_caracteres?: number
          mapa_crencas?: string
          perfil_vendas?: string
          plano_evolucao?: string
          plano_inicio?: string | null
          regras?: string
          tom?: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          contexto?: string
          id?: number
          limite_caracteres?: number
          mapa_crencas?: string
          perfil_vendas?: string
          plano_evolucao?: string
          plano_inicio?: string | null
          regras?: string
          tom?: string
          updated_at?: string
        }
        Relationships: []
      }
      compromisso_ocorrencias: {
        Row: {
          cancelado: boolean
          compromisso_id: string
          concluido: boolean
          created_at: string
          data: string | null
          data_original: string
          hora_fim: string | null
          hora_inicio: string | null
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancelado?: boolean
          compromisso_id: string
          concluido?: boolean
          created_at?: string
          data?: string | null
          data_original: string
          hora_fim?: string | null
          hora_inicio?: string | null
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cancelado?: boolean
          compromisso_id?: string
          concluido?: boolean
          created_at?: string
          data?: string | null
          data_original?: string
          hora_fim?: string | null
          hora_inicio?: string | null
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "compromisso_ocorrencias_compromisso_id_fkey"
            columns: ["compromisso_id"]
            isOneToOne: false
            referencedRelation: "compromissos"
            referencedColumns: ["id"]
          },
        ]
      }
      compromissos: {
        Row: {
          area: string
          concluido: boolean
          created_at: string
          criado_por: string | null
          data: string
          hora_fim: string
          hora_inicio: string
          id: string
          observacao: string | null
          recorrencia: string
          recorrencia_fim: string | null
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          area?: string
          concluido?: boolean
          created_at?: string
          criado_por?: string | null
          data: string
          hora_fim: string
          hora_inicio: string
          id?: string
          observacao?: string | null
          recorrencia?: string
          recorrencia_fim?: string | null
          titulo: string
          updated_at?: string
        }
        Update: {
          area?: string
          concluido?: boolean
          created_at?: string
          criado_por?: string | null
          data?: string
          hora_fim?: string
          hora_inicio?: string
          id?: string
          observacao?: string | null
          recorrencia?: string
          recorrencia_fim?: string | null
          titulo?: string
          updated_at?: string
        }
        Relationships: []
      }
      cron_segredos: {
        Row: {
          created_at: string
          nome: string
          valor: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          nome: string
          valor: string
        }
        Update: {
          created_at?: string
          nome?: string
          valor?: string
        }
        Relationships: []
      }
      google_busy_blocks: {
        Row: {
          created_at: string
          data: string
          google_event_id: string
          hora_fim: string
          hora_inicio: string
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data: string
          google_event_id: string
          hora_fim: string
          hora_inicio: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          data?: string
          google_event_id?: string
          hora_fim?: string
          hora_inicio?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      google_calendar_connections: {
        Row: {
          calendar_id: string
          calendar_timezone: string | null
          created_at: string
          google_email: string | null
          id: string
          last_error_code: string | null
          last_sync_at: string | null
          needs_reconnect: boolean
          sync_lock_until: string | null
          sync_token: string | null
          updated_at: string
          user_id: string
          webhook_channel_id: string | null
          webhook_expiration: string | null
          webhook_resource_id: string | null
          webhook_token: string | null
        }
        ComputedFields: never
        Insert: {
          calendar_id?: string
          calendar_timezone?: string | null
          created_at?: string
          google_email?: string | null
          id?: string
          last_error_code?: string | null
          last_sync_at?: string | null
          needs_reconnect?: boolean
          sync_lock_until?: string | null
          sync_token?: string | null
          updated_at?: string
          user_id: string
          webhook_channel_id?: string | null
          webhook_expiration?: string | null
          webhook_resource_id?: string | null
          webhook_token?: string | null
        }
        Update: {
          calendar_id?: string
          calendar_timezone?: string | null
          created_at?: string
          google_email?: string | null
          id?: string
          last_error_code?: string | null
          last_sync_at?: string | null
          needs_reconnect?: boolean
          sync_lock_until?: string | null
          sync_token?: string | null
          updated_at?: string
          user_id?: string
          webhook_channel_id?: string | null
          webhook_expiration?: string | null
          webhook_resource_id?: string | null
          webhook_token?: string | null
        }
        Relationships: []
      }
      google_calendar_event_links: {
        Row: {
          agendamento_id: string | null
          created_at: string
          etag: string | null
          google_event_id: string
          google_updated: string | null
          id: string
          origem: string
          origem_chave: string
          origem_id: string
          source_date: string | null
          source_updated_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agendamento_id?: string | null
          created_at?: string
          etag?: string | null
          google_event_id: string
          google_updated?: string | null
          id?: string
          origem?: string
          origem_chave: string
          origem_id: string
          source_date?: string | null
          source_updated_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          agendamento_id?: string | null
          created_at?: string
          etag?: string | null
          google_event_id?: string
          google_updated?: string | null
          id?: string
          origem?: string
          origem_chave?: string
          origem_id?: string
          source_date?: string | null
          source_updated_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "google_calendar_event_links_agendamento_id_fkey"
            columns: ["agendamento_id"]
            isOneToOne: false
            referencedRelation: "tarefa_agendamentos"
            referencedColumns: ["id"]
          },
        ]
      }
      google_calendar_oauth_states: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          state_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          state_hash: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          state_hash?: string
          user_id?: string
        }
        Relationships: []
      }
      meta_comentarios: {
        Row: {
          autor_id: string | null
          conteudo: string
          created_at: string
          id: string
          meta_id: string
        }
        ComputedFields: never
        Insert: {
          autor_id?: string | null
          conteudo: string
          created_at?: string
          id?: string
          meta_id: string
        }
        Update: {
          autor_id?: string | null
          conteudo?: string
          created_at?: string
          id?: string
          meta_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meta_comentarios_meta_id_fkey"
            columns: ["meta_id"]
            isOneToOne: false
            referencedRelation: "metas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meta_comentarios_meta_id_fkey"
            columns: ["meta_id"]
            isOneToOne: false
            referencedRelation: "metas_with_responsavel"
            referencedColumns: ["id"]
          },
        ]
      }
      meta_funil_etapas: {
        Row: {
          created_at: string
          id: string
          meta_id: string
          nome: string
          ordem: number
          updated_at: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          meta_id: string
          nome: string
          ordem?: number
          updated_at?: string
          valor?: number
        }
        Update: {
          created_at?: string
          id?: string
          meta_id?: string
          nome?: string
          ordem?: number
          updated_at?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "meta_funil_etapas_meta_id_fkey"
            columns: ["meta_id"]
            isOneToOne: false
            referencedRelation: "metas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meta_funil_etapas_meta_id_fkey"
            columns: ["meta_id"]
            isOneToOne: false
            referencedRelation: "metas_with_responsavel"
            referencedColumns: ["id"]
          },
        ]
      }
      meta_lancamentos: {
        Row: {
          created_at: string
          data_lancamento: string
          id: string
          is_demo: boolean
          lancado_por: string | null
          meta_id: string
          observacao: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_lancamento: string
          id?: string
          is_demo?: boolean
          lancado_por?: string | null
          meta_id: string
          observacao?: string | null
          valor: number
        }
        Update: {
          created_at?: string
          data_lancamento?: string
          id?: string
          is_demo?: boolean
          lancado_por?: string | null
          meta_id?: string
          observacao?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "meta_lancamentos_meta_id_fkey"
            columns: ["meta_id"]
            isOneToOne: false
            referencedRelation: "metas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meta_lancamentos_meta_id_fkey"
            columns: ["meta_id"]
            isOneToOne: false
            referencedRelation: "metas_with_responsavel"
            referencedColumns: ["id"]
          },
        ]
      }
      meta_responsaveis: {
        Row: {
          adicionado_por: string | null
          created_at: string
          meta_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          adicionado_por?: string | null
          created_at?: string
          meta_id: string
          user_id: string
        }
        Update: {
          adicionado_por?: string | null
          created_at?: string
          meta_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meta_responsaveis_meta_id_fkey"
            columns: ["meta_id"]
            isOneToOne: false
            referencedRelation: "metas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meta_responsaveis_meta_id_fkey"
            columns: ["meta_id"]
            isOneToOne: false
            referencedRelation: "metas_with_responsavel"
            referencedColumns: ["id"]
          },
        ]
      }
      metas: {
        Row: {
          area: string
          arquivada_em: string | null
          created_at: string
          criado_por: string | null
          data_fim: string
          data_inicio: string
          descricao: string | null
          funil_ativo: boolean
          id: string
          is_demo: boolean
          is_inverse: boolean
          meta_aderencia: number
          metric_type: string
          nome: string
          periodicidade: string
          responsavel_id: string | null
          status: string
          unidade: string
          updated_at: string
          valor_alvo: number
          valor_atual: number
        }
        ComputedFields: never
        Insert: {
          area: string
          arquivada_em?: string | null
          created_at?: string
          criado_por?: string | null
          data_fim: string
          data_inicio: string
          descricao?: string | null
          funil_ativo?: boolean
          id?: string
          is_demo?: boolean
          is_inverse?: boolean
          meta_aderencia?: number
          metric_type?: string
          nome: string
          periodicidade: string
          responsavel_id?: string | null
          status?: string
          unidade: string
          updated_at?: string
          valor_alvo: number
          valor_atual?: number
        }
        Update: {
          area?: string
          arquivada_em?: string | null
          created_at?: string
          criado_por?: string | null
          data_fim?: string
          data_inicio?: string
          descricao?: string | null
          funil_ativo?: boolean
          id?: string
          is_demo?: boolean
          is_inverse?: boolean
          meta_aderencia?: number
          metric_type?: string
          nome?: string
          periodicidade?: string
          responsavel_id?: string | null
          status?: string
          unidade?: string
          updated_at?: string
          valor_alvo?: number
          valor_atual?: number
        }
        Relationships: []
      }
      notification_templates: {
        Row: {
          ativo: boolean
          canal: string
          created_at: string
          criado_por: string | null
          descricao: string | null
          evento: string
          id: string
          is_custom: boolean
          mensagem_template: string
          nome: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          canal?: string
          created_at?: string
          criado_por?: string | null
          descricao?: string | null
          evento: string
          id?: string
          is_custom?: boolean
          mensagem_template: string
          nome: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          canal?: string
          created_at?: string
          criado_por?: string | null
          descricao?: string | null
          evento?: string
          id?: string
          is_custom?: boolean
          mensagem_template?: string
          nome?: string
          updated_at?: string
        }
        Relationships: []
      }
      planejamento_semanal: {
        Row: {
          complementary_ids: string[]
          created_at: string
          foco: string
          id: string
          lesson: string
          pending: string
          priority_ids: string[]
          saved_at: string | null
          semana_inicio: string
          updated_at: string
          user_id: string
          wins: string
        }
        ComputedFields: never
        Insert: {
          complementary_ids?: string[]
          created_at?: string
          foco?: string
          id?: string
          lesson?: string
          pending?: string
          priority_ids?: string[]
          saved_at?: string | null
          semana_inicio: string
          updated_at?: string
          user_id?: string
          wins?: string
        }
        Update: {
          complementary_ids?: string[]
          created_at?: string
          foco?: string
          id?: string
          lesson?: string
          pending?: string
          priority_ids?: string[]
          saved_at?: string | null
          semana_inicio?: string
          updated_at?: string
          user_id?: string
          wins?: string
        }
        Relationships: []
      }
      plano_tarefas: {
        Row: {
          concluida: boolean
          created_at: string
          data_fim: string | null
          data_inicio: string | null
          descricao: string
          dia_semana_mensal: number | null
          dias_semana: number[] | null
          duracao_minutos: number | null
          esforco: number
          execucoes_planejadas: number
          frequencia: string
          horario_preferencial: string | null
          id: string
          impacto: number
          ordem: number
          plano_id: string
          prazo: string | null
          primeiro_passo: string | null
          quantidade_planejada: number
          recorrencia_mensal: string
          responsavel_id: string | null
          semana_do_mes: number | null
          unidade: string
          versao_minima: string | null
        }
        ComputedFields: never
        Insert: {
          concluida?: boolean
          created_at?: string
          data_fim?: string | null
          data_inicio?: string | null
          descricao: string
          dia_semana_mensal?: number | null
          dias_semana?: number[] | null
          duracao_minutos?: number | null
          esforco?: number
          execucoes_planejadas?: number
          frequencia?: string
          horario_preferencial?: string | null
          id?: string
          impacto?: number
          ordem?: number
          plano_id: string
          prazo?: string | null
          primeiro_passo?: string | null
          quantidade_planejada?: number
          recorrencia_mensal?: string
          responsavel_id?: string | null
          semana_do_mes?: number | null
          unidade?: string
          versao_minima?: string | null
        }
        Update: {
          concluida?: boolean
          created_at?: string
          data_fim?: string | null
          data_inicio?: string | null
          descricao?: string
          dia_semana_mensal?: number | null
          dias_semana?: number[] | null
          duracao_minutos?: number | null
          esforco?: number
          execucoes_planejadas?: number
          frequencia?: string
          horario_preferencial?: string | null
          id?: string
          impacto?: number
          ordem?: number
          plano_id?: string
          prazo?: string | null
          primeiro_passo?: string | null
          quantidade_planejada?: number
          recorrencia_mensal?: string
          responsavel_id?: string | null
          semana_do_mes?: number | null
          unidade?: string
          versao_minima?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "plano_tarefas_plano_id_fkey"
            columns: ["plano_id"]
            isOneToOne: false
            referencedRelation: "planos_acao"
            referencedColumns: ["id"]
          },
        ]
      }
      planos_acao: {
        Row: {
          created_at: string
          criado_por: string | null
          id: string
          is_demo: boolean
          meta_id: string | null
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          criado_por?: string | null
          id?: string
          is_demo?: boolean
          meta_id?: string | null
          titulo: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          criado_por?: string | null
          id?: string
          is_demo?: boolean
          meta_id?: string | null
          titulo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "planos_acao_meta_id_fkey"
            columns: ["meta_id"]
            isOneToOne: false
            referencedRelation: "metas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planos_acao_meta_id_fkey"
            columns: ["meta_id"]
            isOneToOne: false
            referencedRelation: "metas_with_responsavel"
            referencedColumns: ["id"]
          },
        ]
      }
      prioridade_dia: {
        Row: {
          created_at: string
          data: string
          id: string
          referencia: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data: string
          id?: string
          referencia: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          data?: string
          id?: string
          referencia?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          company: string | null
          created_at: string | null
          email: string
          full_name: string
          id: string
          is_active: boolean
          is_approved: boolean
          phone: string | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          company?: string | null
          created_at?: string | null
          email: string
          full_name: string
          id: string
          is_active?: boolean
          is_approved?: boolean
          phone?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          company?: string | null
          created_at?: string | null
          email?: string
          full_name?: string
          id?: string
          is_active?: boolean
          is_approved?: boolean
          phone?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      project_config: {
        Row: {
          key: string
          updated_at: string | null
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string | null
          value: string
        }
        Update: {
          key?: string
          updated_at?: string | null
          value?: string
        }
        Relationships: []
      }
      tarefa_agendamentos: {
        Row: {
          created_at: string
          criado_por: string | null
          cronometro_iniciado_em: string | null
          cronometro_segundos: number
          cronometro_usuario_id: string | null
          data: string
          duracao_minutos: number
          hora_inicio: string
          id: string
          observacao: string | null
          remarcacoes: number
          tarefa_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          criado_por?: string | null
          cronometro_iniciado_em?: string | null
          cronometro_segundos?: number
          cronometro_usuario_id?: string | null
          data: string
          duracao_minutos?: number
          hora_inicio: string
          id?: string
          observacao?: string | null
          remarcacoes?: number
          tarefa_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          criado_por?: string | null
          cronometro_iniciado_em?: string | null
          cronometro_segundos?: number
          cronometro_usuario_id?: string | null
          data?: string
          duracao_minutos?: number
          hora_inicio?: string
          id?: string
          observacao?: string | null
          remarcacoes?: number
          tarefa_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_agendamentos_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "plano_tarefas"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefa_execucoes: {
        Row: {
          agendamento_id: string | null
          created_at: string
          data_referencia: string
          id: string
          observacao: string | null
          quantidade: number
          registrado_por: string | null
          tarefa_id: string
          tempo_real_minutos: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agendamento_id?: string | null
          created_at?: string
          data_referencia: string
          id?: string
          observacao?: string | null
          quantidade?: number
          registrado_por?: string | null
          tarefa_id: string
          tempo_real_minutos?: number | null
          updated_at?: string
        }
        Update: {
          agendamento_id?: string | null
          created_at?: string
          data_referencia?: string
          id?: string
          observacao?: string | null
          quantidade?: number
          registrado_por?: string | null
          tarefa_id?: string
          tempo_real_minutos?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tarefa_execucoes_agendamento_id_fkey"
            columns: ["agendamento_id"]
            isOneToOne: false
            referencedRelation: "tarefa_agendamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefa_execucoes_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "plano_tarefas"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_envios: {
        Row: {
          created_at: string
          data: string
          id: string
          referencia: string
          status: string
          tipo: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data: string
          id?: string
          referencia: string
          status?: string
          tipo: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          data?: string
          id?: string
          referencia?: string
          status?: string
          tipo?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_log: {
        Row: {
          criado_em: string
          destino_mascarado: string | null
          erro: string | null
          id: string
          referencia: string | null
          status: string
          tipo: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          destino_mascarado?: string | null
          erro?: string | null
          id?: string
          referencia?: string | null
          status: string
          tipo: string
          user_id?: string | null
        }
        Update: {
          criado_em?: string
          destino_mascarado?: string | null
          erro?: string | null
          id?: string
          referencia?: string | null
          status?: string
          tipo?: string
          user_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      metas_with_responsavel: {
        Row: {
          area: string | null
          arquivada_em: string | null
          created_at: string | null
          criado_por: string | null
          data_fim: string | null
          data_inicio: string | null
          descricao: string | null
          funil_ativo: boolean | null
          id: string | null
          is_demo: boolean | null
          is_inverse: boolean | null
          meta_aderencia: number | null
          metric_type: string | null
          nome: string | null
          periodicidade: string | null
          responsavel_avatar: string | null
          responsavel_email: string | null
          responsavel_id: string | null
          responsavel_nome: string | null
          status: string | null
          unidade: string | null
          updated_at: string | null
          valor_alvo: number | null
          valor_atual: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      acquire_google_calendar_sync_lock: {
        Args: { _seconds?: number; _user_id: string }
        Returns: boolean
      }
      aplicar_planejamento_semanal: {
        Args: { p_agenda: Json; p_fim: string; p_inicio: string }
        Returns: Json
      }
      atualizar_meta_com_responsaveis: {
        Args: { p_meta_id: string; p_patch: Json; p_responsaveis: string[] }
        Returns: undefined
      }
      calcular_status_meta: {
        Args: {
          p_data_fim: string
          p_data_inicio: string
          p_is_inverse?: boolean
          p_valor_alvo: number
          p_valor_atual: number
        }
        Returns: string
      }
      can_access_meta: { Args: { p_meta_id: string }; Returns: boolean }
      can_access_plan: { Args: { p_plano_id: string }; Returns: boolean }
      can_access_task: { Args: { p_tarefa_id: string }; Returns: boolean }
      criar_meta_com_responsaveis: {
        Args: { p_meta: Json; p_responsaveis: string[] }
        Returns: string
      }
      delete_own_api_key: { Args: { p_service_name: string }; Returns: boolean }
      ensure_auth_trigger: { Args: Record<PropertyKey, never>; Returns: Json }
      get_handle_new_user_def: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_team_directory: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          full_name: string
          id: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_active_member: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_meta_responsavel: {
        Args: { p_meta_id: string; p_user_id?: string }
        Returns: boolean
      }
      is_task_responsavel: { Args: { p_tarefa_id: string }; Returns: boolean }
      read_user_api_key: {
        Args: { p_service_name: string; p_user_id: string }
        Returns: string
      }
      read_vault_secret: { Args: { p_key: string }; Returns: string }
      recalcular_status_metas: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      release_google_calendar_sync_lock: {
        Args: { _user_id: string }
        Returns: undefined
      }
      resolve_active_api_key: {
        Args: { p_service_name: string }
        Returns: Json
      }
      store_own_api_key: {
        Args: {
          p_label?: string
          p_secret_value: string
          p_service_name: string
        }
        Returns: string
      }
      store_vault_secret: {
        Args: { p_key: string; p_value: string }
        Returns: string
      }
    }
    Enums: {
      app_role: "admin" | "supervisor" | "agent"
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
      app_role: ["admin", "supervisor", "agent"],
    },
  },
} as const
