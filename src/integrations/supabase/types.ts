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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      achievements: {
        Row: {
          achieved_on: string
          created_at: string
          details: string
          id: string
          kind: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          achieved_on?: string
          created_at?: string
          details?: string
          id?: string
          kind?: string
          title: string
          user_id?: string
        }
        Update: {
          achieved_on?: string
          created_at?: string
          details?: string
          id?: string
          kind?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      app_state: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      briefing_segments: {
        Row: {
          audio_path: string | null
          briefing_id: string
          duration_seconds: number | null
          id: string
          material: string
          position: number
          script: string | null
          target_words: number
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          audio_path?: string | null
          briefing_id: string
          duration_seconds?: number | null
          id?: string
          material: string
          position: number
          script?: string | null
          target_words: number
          title: string
          user_id: string
        }
        Update: {
          audio_path?: string | null
          briefing_id?: string
          duration_seconds?: number | null
          id?: string
          material?: string
          position?: number
          script?: string | null
          target_words?: number
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "briefing_segments_briefing_id_fkey"
            columns: ["briefing_id"]
            isOneToOne: false
            referencedRelation: "briefings"
            referencedColumns: ["id"]
          },
        ]
      }
      briefings: {
        Row: {
          briefing_date: string
          created_at: string
          error: string | null
          id: string
          lease_until: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          briefing_date: string
          created_at?: string
          error?: string | null
          id?: string
          lease_until?: string | null
          status?: string
          user_id: string
        }
        Update: {
          briefing_date?: string
          created_at?: string
          error?: string | null
          id?: string
          lease_until?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      cases: {
        Row: {
          case_date: string
          created_at: string
          curriculum_area: string
          diagnosis: string
          id: string
          learning_points: string
          organism: string
          reflection: string
          setting: string
          summary: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          case_date?: string
          created_at?: string
          curriculum_area?: string
          diagnosis?: string
          id?: string
          learning_points?: string
          organism?: string
          reflection?: string
          setting?: string
          summary?: string
          title: string
          user_id?: string
        }
        Update: {
          case_date?: string
          created_at?: string
          curriculum_area?: string
          diagnosis?: string
          id?: string
          learning_points?: string
          organism?: string
          reflection?: string
          setting?: string
          summary?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      mentor_answers: {
        Row: {
          answer: string
          created_at: string
          id: string
          question: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          created_at?: string
          id?: string
          question: string
          user_id?: string
        }
        Update: {
          answer?: string
          created_at?: string
          id?: string
          question?: string
          user_id?: string
        }
        Relationships: []
      }
      news_items: {
        Row: {
          doi: string | null
          fetched_at: string
          id: string
          kind: string
          published_at: string
          region: string
          source: string
          source_type: string
          summary: string
          title: string
          url: string
        }
        ComputedFields: never
        Insert: {
          doi?: string | null
          fetched_at?: string
          id?: string
          kind?: string
          published_at?: string
          region: string
          source: string
          source_type: string
          summary?: string
          title: string
          url: string
        }
        Update: {
          doi?: string | null
          fetched_at?: string
          id?: string
          kind?: string
          published_at?: string
          region?: string
          source?: string
          source_type?: string
          summary?: string
          title?: string
          url?: string
        }
        Relationships: []
      }
      practice_question_keys: {
        Row: {
          created_at: string
          id: string
          question: NonNullable<Json>
          selected_index: number | null
          topic: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          question: NonNullable<Json>
          selected_index?: number | null
          topic: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          question?: NonNullable<Json>
          selected_index?: number | null
          topic?: string
          user_id?: string
        }
        Relationships: []
      }
      question_attempts: {
        Row: {
          created_at: string
          id: string
          is_correct: boolean
          question: string
          topic: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_correct: boolean
          question: string
          topic: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_correct?: boolean
          question?: string
          topic?: string
          user_id?: string
        }
        Relationships: []
      }
      spotlights: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          id: string
          requested_by: string | null
          spotlight_date: string | null
          topic: string
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          created_at?: string
          id?: string
          requested_by?: string | null
          spotlight_date?: string | null
          topic: string
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          requested_by?: string | null
          spotlight_date?: string | null
          topic?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      submit_practice_answer: {
        Args: { p_question_id: string; p_selected_index: number }
        Returns: Json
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
