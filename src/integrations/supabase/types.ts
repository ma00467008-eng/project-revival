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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      agent_daily: {
        Row: {
          commission: number
          created_at: string
          day: string
          player_id: string
          stats: NonNullable<Json>
          team_bet: number
          team_deposit: number
        }
        ComputedFields: never
        Insert: {
          commission?: number
          created_at?: string
          day: string
          player_id: string
          stats?: NonNullable<Json>
          team_bet?: number
          team_deposit?: number
        }
        Update: {
          commission?: number
          created_at?: string
          day?: string
          player_id?: string
          stats?: NonNullable<Json>
          team_bet?: number
          team_deposit?: number
        }
        Relationships: [
          {
            foreignKeyName: "agent_daily_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_days_closed: {
        Row: {
          closed_at: string
          day: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string
          day: string
        }
        Update: {
          closed_at?: string
          day?: string
        }
        Relationships: []
      }
      agent_live_payouts: {
        Row: {
          agent_id: string
          amount: number
          created_at: string
          day: string
          id: number
          rate: number
          team_bet: number
        }
        ComputedFields: never
        Insert: {
          agent_id: string
          amount: number
          created_at?: string
          day: string
          id?: number
          rate: number
          team_bet?: number
        }
        Update: {
          agent_id?: string
          amount?: number
          created_at?: string
          day?: string
          id?: number
          rate?: number
          team_bet?: number
        }
        Relationships: []
      }
      agent_salaries: {
        Row: {
          amount: number
          base: number
          created_at: string
          day: string
          id: number
          player_id: string
          rank: string
          rate: number
        }
        ComputedFields: never
        Insert: {
          amount: number
          base: number
          created_at?: string
          day: string
          id?: number
          player_id: string
          rank: string
          rate: number
        }
        Update: {
          amount?: number
          base?: number
          created_at?: string
          day?: string
          id?: number
          player_id?: string
          rank?: string
          rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "agent_salaries_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      app_secrets: {
        Row: {
          key: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          value: string
        }
        Update: {
          key?: string
          value?: string
        }
        Relationships: []
      }
      bets: {
        Row: {
          amount: number
          created_at: string
          game: string
          id: string
          pick: string
          player_id: string
          round: string
          settled_at: string | null
          status: string
          win: number
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          game: string
          id: string
          pick?: string
          player_id: string
          round?: string
          settled_at?: string | null
          status?: string
          win?: number
        }
        Update: {
          amount?: number
          created_at?: string
          game?: string
          id?: string
          pick?: string
          player_id?: string
          round?: string
          settled_at?: string | null
          status?: string
          win?: number
        }
        Relationships: [
          {
            foreignKeyName: "bets_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      bound_accounts: {
        Row: {
          account: string
          created_at: string
          id: number
          method: string
          name: string
          player_id: string
        }
        ComputedFields: never
        Insert: {
          account: string
          created_at?: string
          id?: number
          method: string
          name: string
          player_id: string
        }
        Update: {
          account?: string
          created_at?: string
          id?: number
          method?: string
          name?: string
          player_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bound_accounts_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      deposits: {
        Row: {
          amount: number
          bonus: number
          created_at: string
          decided_at: string | null
          first_bonus: number
          id: string
          method: string
          player_id: string
          proof: string
          reason: string
          sender_account: string
          status: string
          trx_id: string
          wager_added: number
        }
        ComputedFields: never
        Insert: {
          amount: number
          bonus?: number
          created_at?: string
          decided_at?: string | null
          first_bonus?: number
          id: string
          method: string
          player_id: string
          proof?: string
          reason?: string
          sender_account?: string
          status?: string
          trx_id?: string
          wager_added?: number
        }
        Update: {
          amount?: number
          bonus?: number
          created_at?: string
          decided_at?: string | null
          first_bonus?: number
          id?: string
          method?: string
          player_id?: string
          proof?: string
          reason?: string
          sender_account?: string
          status?: string
          trx_id?: string
          wager_added?: number
        }
        Relationships: [
          {
            foreignKeyName: "deposits_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      gift_claims: {
        Row: {
          amount: number
          code: string
          created_at: string
          player_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          code: string
          created_at?: string
          player_id: string
        }
        Update: {
          amount?: number
          code?: string
          created_at?: string
          player_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gift_claims_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      ledger: {
        Row: {
          amount: number
          balance_after: number | null
          created_at: string
          detail: string
          id: number
          player_id: string
          type: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          balance_after?: number | null
          created_at?: string
          detail?: string
          id?: number
          player_id: string
          type: string
        }
        Update: {
          amount?: number
          balance_after?: number | null
          created_at?: string
          detail?: string
          id?: number
          player_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "ledger_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      loss_bonus_paid: {
        Row: {
          amount: number
          day: string
          player_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          day: string
          player_id: string
        }
        Update: {
          amount?: number
          day?: string
          player_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "loss_bonus_paid_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_rewards: {
        Row: {
          amount: number
          created_at: string
          deposit_amount: number
          deposit_no: number
          id: number
          invitee_id: string
          inviter_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          deposit_amount?: number
          deposit_no: number
          id?: number
          invitee_id: string
          inviter_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          deposit_amount?: number
          deposit_no?: number
          id?: number
          invitee_id?: string
          inviter_id?: string
        }
        Relationships: []
      }
      pin_failures: {
        Row: {
          created_at: string
          id: number
          player_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          player_id: string
        }
        Update: {
          created_at?: string
          id?: number
          player_id?: string
        }
        Relationships: []
      }
      player_sessions: {
        Row: {
          created_at: string
          expires_at: string
          player_id: string
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          player_id: string
          token: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          player_id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_sessions_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      players: {
        Row: {
          agent_rank: string
          balance: number
          created_at: string
          deposit_count: number
          deposit_restricted: boolean
          id: string
          invite: string
          is_admin: boolean
          last_login: string | null
          notes: string
          pass_hash: string
          phone: string
          salary_balance: number
          suspended: boolean
          total_deposit: number
          total_withdraw: number
          uid: string
          vip: number
          wager_done: number
          wager_required: number
          withdraw_restricted: boolean
          _player_json: Json | null
        }
        ComputedFields: "_player_json"
        Insert: {
          agent_rank?: string
          balance?: number
          created_at?: string
          deposit_count?: number
          deposit_restricted?: boolean
          id?: string
          invite?: string
          is_admin?: boolean
          last_login?: string | null
          notes?: string
          pass_hash: string
          phone: string
          salary_balance?: number
          suspended?: boolean
          total_deposit?: number
          total_withdraw?: number
          uid: string
          vip?: number
          wager_done?: number
          wager_required?: number
          withdraw_restricted?: boolean
        }
        Update: {
          agent_rank?: string
          balance?: number
          created_at?: string
          deposit_count?: number
          deposit_restricted?: boolean
          id?: string
          invite?: string
          is_admin?: boolean
          last_login?: string | null
          notes?: string
          pass_hash?: string
          phone?: string
          salary_balance?: number
          suspended?: boolean
          total_deposit?: number
          total_withdraw?: number
          uid?: string
          vip?: number
          wager_done?: number
          wager_required?: number
          withdraw_restricted?: boolean
        }
        Relationships: []
      }
      risk_incidents: {
        Row: {
          created_at: string
          detail: string
          game: string
          id: number
          player_id: string
          round: string
          type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail: string
          game: string
          id?: number
          player_id: string
          round: string
          type: string
        }
        Update: {
          created_at?: string
          detail?: string
          game?: string
          id?: number
          player_id?: string
          round?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "risk_incidents_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      site_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      wager_log: {
        Row: {
          amount: number
          created_at: string
          id: number
          player_id: string
          reason: string
          source: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: number
          player_id: string
          reason?: string
          source: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: number
          player_id?: string
          reason?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "wager_log_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      withdrawals: {
        Row: {
          account_name: string
          account_number: string
          amount: number
          created_at: string
          decided_at: string | null
          id: string
          method: string
          player_id: string
          reason: string
          risk_flag: boolean
          salary_part: number
          salary_refunded: boolean
          status: string
          wager_added: number
        }
        ComputedFields: never
        Insert: {
          account_name?: string
          account_number?: string
          amount: number
          created_at?: string
          decided_at?: string | null
          id: string
          method: string
          player_id: string
          reason?: string
          risk_flag?: boolean
          salary_part?: number
          salary_refunded?: boolean
          status?: string
          wager_added?: number
        }
        Update: {
          account_name?: string
          account_number?: string
          amount?: number
          created_at?: string
          decided_at?: string | null
          id?: string
          method?: string
          player_id?: string
          reason?: string
          risk_flag?: boolean
          salary_part?: number
          salary_refunded?: boolean
          status?: string
          wager_added?: number
        }
        Relationships: [
          {
            foreignKeyName: "withdrawals_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _add_wager: {
        Args: {
          p_amount: number
          p_player: string
          p_reason: string
          p_source: string
        }
        Returns: undefined
      }
      _admin: {
        Args: { p_token: string }
        Returns: {
          agent_rank: string
          balance: number
          created_at: string
          deposit_count: number
          deposit_restricted: boolean
          id: string
          invite: string
          is_admin: boolean
          last_login: string | null
          notes: string
          pass_hash: string
          phone: string
          salary_balance: number
          suspended: boolean
          total_deposit: number
          total_withdraw: number
          uid: string
          vip: number
          wager_done: number
          wager_required: number
          withdraw_restricted: boolean
        }
        SetofOptions: {
          from: "*"
          to: "players"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _agent_catch_up: { Args: Record<PropertyKey, never>; Returns: undefined }
      _agent_rate: { Args: Record<PropertyKey, never>; Returns: number }
      _agent_stats: {
        Args: { p_from: string; p_root: string; p_to: string }
        Returns: Json
      }
      _agent_team: {
        Args: { p_root: string }
        Returns: {
          lvl: number
          player_id: string
        }[]
      }
      _alv_comm_cfg: { Args: Record<PropertyKey, never>; Returns: Json }
      _alv_pay_due: { Args: { p_agent: string }; Returns: number }
      _alv_team: {
        Args: { p_root: string }
        Returns: {
          created_at: string
          id: string
          level: number
          phone: string
          uid: string
        }[]
      }
      _bonus_cfg: { Args: Record<PropertyKey, never>; Returns: Json }
      _credit: {
        Args: {
          p_amount: number
          p_detail: string
          p_player: string
          p_type: string
        }
        Returns: number
      }
      _new_session: { Args: { p_player: string }; Returns: string }
      _partner_cfg: { Args: Record<PropertyKey, never>; Returns: Json }
      _pin_error: { Args: { p_admin: string; p_pin: string }; Returns: string }
      _pk_day: { Args: Record<PropertyKey, never>; Returns: string }
      _pk_today: { Args: Record<PropertyKey, never>; Returns: string }
      _player_json: {
        Args: {
          p: Omit<
            Database["public"]["Tables"]["players"]["Row"],
            Database["public"]["Tables"]["players"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      _session: {
        Args: { p_token: string }
        Returns: {
          agent_rank: string
          balance: number
          created_at: string
          deposit_count: number
          deposit_restricted: boolean
          id: string
          invite: string
          is_admin: boolean
          last_login: string | null
          notes: string
          pass_hash: string
          phone: string
          salary_balance: number
          suspended: boolean
          total_deposit: number
          total_withdraw: number
          uid: string
          vip: number
          wager_done: number
          wager_required: number
          withdraw_restricted: boolean
        }
        SetofOptions: {
          from: "*"
          to: "players"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_add_wager: {
        Args: {
          p_amount: number
          p_phone: string
          p_reason: string
          p_token: string
        }
        Returns: Json
      }
      admin_adjust_balance: {
        Args: {
          p_delta: number
          p_phone: string
          p_pin: string
          p_reason: string
          p_token: string
        }
        Returns: Json
      }
      admin_agent_detail: {
        Args: { p_phone: string; p_token: string }
        Returns: Json
      }
      admin_agent_pay_salary: {
        Args: {
          p_amount?: number
          p_day: string
          p_phone: string
          p_pin: string
          p_rate: number
          p_token: string
        }
        Returns: Json
      }
      admin_agent_set_rank: {
        Args: { p_phone: string; p_rank: string; p_token: string }
        Returns: Json
      }
      admin_agents: { Args: { p_token: string }; Returns: Json }
      admin_check_pin: {
        Args: { p_pin: string; p_token: string }
        Returns: Json
      }
      admin_clear_risk: {
        Args: { p_phone: string; p_token: string }
        Returns: Json
      }
      admin_clear_wager: {
        Args: { p_phone: string; p_reason: string; p_token: string }
        Returns: Json
      }
      admin_decide_deposit: {
        Args: {
          p_approve: boolean
          p_id: string
          p_pin: string
          p_reason?: string
          p_token: string
        }
        Returns: Json
      }
      admin_decide_deposit_no_pin: {
        Args: {
          p_approve: boolean
          p_id: string
          p_reason?: string
          p_token: string
        }
        Returns: Json
      }
      admin_decide_withdrawal: {
        Args: {
          p_approve: boolean
          p_id: string
          p_pin: string
          p_reason?: string
          p_token: string
          p_wager?: number
        }
        Returns: Json
      }
      admin_decide_withdrawal_no_pin: {
        Args: {
          p_approve: boolean
          p_id: string
          p_reason?: string
          p_token: string
          p_wager?: number
        }
        Returns: Json
      }
      admin_deposit_proof: {
        Args: { p_id: string; p_token: string }
        Returns: Json
      }
      admin_deposits: { Args: { p_token: string }; Returns: Json }
      admin_players: { Args: { p_token: string }; Returns: Json }
      admin_update_player: {
        Args: {
          p_deposit_restricted: boolean
          p_notes: string
          p_phone: string
          p_suspended: boolean
          p_token: string
          p_withdraw_restricted: boolean
        }
        Returns: Json
      }
      admin_withdrawals: { Args: { p_token: string }; Returns: Json }
      agent_close_day: { Args: { p_day: string }; Returns: number }
      agent_live: { Args: { p_token: string }; Returns: Json }
      agent_me: { Args: { p_token: string }; Returns: Json }
      agent_partner: { Args: { p_token: string }; Returns: Json }
      agent_subordinates: {
        Args: {
          p_day?: string
          p_level?: number
          p_token: string
          p_uid?: string
        }
        Returns: Json
      }
      agent_withdraw_salary: {
        Args: {
          p_amount: number
          p_id: string
          p_method: string
          p_token: string
        }
        Returns: Json
      }
      player_accounts: { Args: { p_token: string }; Returns: Json }
      player_bet: {
        Args: {
          p_amount: number
          p_bet_id: string
          p_game: string
          p_pick?: string
          p_round?: string
          p_token: string
        }
        Returns: Json
      }
      player_bind_account: {
        Args: {
          p_account: string
          p_method: string
          p_name: string
          p_token: string
        }
        Returns: Json
      }
      player_change_password: {
        Args: { p_new: string; p_old: string; p_token: string }
        Returns: Json
      }
      player_claim_loss_bonus: { Args: { p_token: string }; Returns: Json }
      player_create_deposit: {
        Args: {
          p_amount: number
          p_id: string
          p_method: string
          p_proof: string
          p_sender: string
          p_token: string
          p_trx: string
        }
        Returns: Json
      }
      player_create_withdrawal: {
        Args: {
          p_amount: number
          p_id: string
          p_method: string
          p_token: string
        }
        Returns: Json
      }
      player_deposits: { Args: { p_token: string }; Returns: Json }
      player_ledger: { Args: { p_token: string }; Returns: Json }
      player_login: {
        Args: { p_password: string; p_phone: string }
        Returns: Json
      }
      player_logout: { Args: { p_token: string }; Returns: Json }
      player_me: { Args: { p_token: string }; Returns: Json }
      player_redeem_gift: {
        Args: { p_code: string; p_token: string }
        Returns: Json
      }
      player_register: {
        Args: { p_invite?: string; p_password: string; p_phone: string }
        Returns: Json
      }
      player_reset_password: {
        Args: { p_new: string; p_token: string }
        Returns: Json
      }
      player_settle: {
        Args: { p_bet_id: string; p_token: string; p_win: number }
        Returns: Json
      }
      player_withdrawals: { Args: { p_token: string }; Returns: Json }
      update_site_setting: {
        Args: { p_key: string; p_pin: string; p_value: Json }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
