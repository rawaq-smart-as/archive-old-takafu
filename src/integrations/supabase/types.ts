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
      curriculum_distributions: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          extracted_text: string | null
          file_url: string | null
          id: string
          local_id: string
          parse_status: string | null
          structured_content: Json | null
          student_ref: string | null
          teacher_id: string
          tenant_id: string | null
          term: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: NonNullable<Json>
          extracted_text?: string | null
          file_url?: string | null
          id?: string
          local_id: string
          parse_status?: string | null
          structured_content?: Json | null
          student_ref?: string | null
          teacher_id?: string
          tenant_id?: string | null
          term?: string | null
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          extracted_text?: string | null
          file_url?: string | null
          id?: string
          local_id?: string
          parse_status?: string | null
          structured_content?: Json | null
          student_ref?: string | null
          teacher_id?: string
          tenant_id?: string | null
          term?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "curriculum_distributions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      evidence: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          extracted_text: string | null
          file_url: string | null
          id: string
          local_id: string
          parse_status: string | null
          structured_content: Json | null
          student_ref: string | null
          teacher_id: string
          tenant_id: string | null
          term: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: NonNullable<Json>
          extracted_text?: string | null
          file_url?: string | null
          id?: string
          local_id: string
          parse_status?: string | null
          structured_content?: Json | null
          student_ref?: string | null
          teacher_id?: string
          tenant_id?: string | null
          term?: string | null
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          extracted_text?: string | null
          file_url?: string | null
          id?: string
          local_id?: string
          parse_status?: string | null
          structured_content?: Json | null
          student_ref?: string | null
          teacher_id?: string
          tenant_id?: string | null
          term?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "evidence_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      invitations: {
        Row: {
          created_at: string
          created_by: string
          email: string | null
          expires_at: string
          id: string
          note: string
          status: string
          student_ref: string | null
          teacher_id: string | null
          tenant_id: string
          token: string
          type: Database["public"]["Enums"]["app_role"]
          used_at: string | null
          used_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          email?: string | null
          expires_at: string
          id?: string
          note?: string
          status?: string
          student_ref?: string | null
          teacher_id?: string | null
          tenant_id: string
          token?: string
          type: Database["public"]["Enums"]["app_role"]
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          email?: string | null
          expires_at?: string
          id?: string
          note?: string
          status?: string
          student_ref?: string | null
          teacher_id?: string | null
          tenant_id?: string
          token?: string
          type?: Database["public"]["Enums"]["app_role"]
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invitations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_plans: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          id: string
          local_id: string
          student_ref: string | null
          teacher_id: string
          tenant_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          local_id: string
          student_ref?: string | null
          teacher_id?: string
          tenant_id?: string | null
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          local_id?: string
          student_ref?: string | null
          teacher_id?: string
          tenant_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_plans_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      lessons: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          id: string
          local_id: string
          student_ref: string | null
          teacher_id: string
          tenant_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          local_id: string
          student_ref?: string | null
          teacher_id?: string
          tenant_id?: string | null
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          local_id?: string
          student_ref?: string | null
          teacher_id?: string
          tenant_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lessons_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_templates: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          extracted_text: string | null
          file_url: string | null
          id: string
          local_id: string
          parse_status: string | null
          structured_content: Json | null
          student_ref: string | null
          teacher_id: string
          tenant_id: string | null
          term: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: NonNullable<Json>
          extracted_text?: string | null
          file_url?: string | null
          id?: string
          local_id: string
          parse_status?: string | null
          structured_content?: Json | null
          student_ref?: string | null
          teacher_id?: string
          tenant_id?: string | null
          term?: string | null
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          extracted_text?: string | null
          file_url?: string | null
          id?: string
          local_id?: string
          parse_status?: string | null
          structured_content?: Json | null
          student_ref?: string | null
          teacher_id?: string
          tenant_id?: string | null
          term?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_templates_tenant_fk"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          id: string
          local_id: string
          student_ref: string | null
          teacher_id: string
          tenant_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          local_id: string
          student_ref?: string | null
          teacher_id?: string
          tenant_id?: string | null
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          local_id?: string
          student_ref?: string | null
          teacher_id?: string
          tenant_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      review_comments: {
        Row: {
          body: string
          created_at: string
          id: string
          link_id: string
          owner_id: string
          reviewer: string
          section: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          link_id: string
          owner_id: string
          reviewer: string
          section?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          link_id?: string
          owner_id?: string
          reviewer?: string
          section?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_comments_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "review_links"
            referencedColumns: ["id"]
          },
        ]
      }
      review_links: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          note: string
          owner_id: string
          status: string
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          note?: string
          owner_id: string
          status?: string
          token: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          note?: string
          owner_id?: string
          status?: string
          token?: string
        }
        Relationships: []
      }
      student_plans: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          extracted_text: string | null
          file_url: string | null
          id: string
          local_id: string
          parse_status: string | null
          structured_content: Json | null
          student_ref: string | null
          teacher_id: string
          tenant_id: string | null
          term: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: NonNullable<Json>
          extracted_text?: string | null
          file_url?: string | null
          id?: string
          local_id: string
          parse_status?: string | null
          structured_content?: Json | null
          student_ref?: string | null
          teacher_id?: string
          tenant_id?: string | null
          term?: string | null
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          extracted_text?: string | null
          file_url?: string | null
          id?: string
          local_id?: string
          parse_status?: string | null
          structured_content?: Json | null
          student_ref?: string | null
          teacher_id?: string
          tenant_id?: string | null
          term?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_plans_tenant_fk"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          created_at: string
          grade: string
          id: string
          name: string
          student_ref: string
          teacher_id: string
          tenant_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grade?: string
          id?: string
          name: string
          student_ref: string
          teacher_id?: string
          tenant_id?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          grade?: string
          id?: string
          name?: string
          student_ref?: string
          teacher_id?: string
          tenant_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "students_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_backups: {
        Row: {
          files: number
          id: string
          saved_at: string
          state: NonNullable<Json>
          students: number
          tenant_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          files?: number
          id?: string
          saved_at?: string
          state: NonNullable<Json>
          students?: number
          tenant_id?: string | null
          user_id?: string
        }
        Update: {
          files?: number
          id?: string
          saved_at?: string
          state?: NonNullable<Json>
          students?: number
          tenant_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      tenant_members: {
        Row: {
          created_at: string
          full_name: string
          role: Database["public"]["Enums"]["app_role"]
          student_ref: string | null
          teacher_id: string | null
          tenant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name?: string
          role: Database["public"]["Enums"]["app_role"]
          student_ref?: string | null
          teacher_id?: string | null
          tenant_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          full_name?: string
          role?: Database["public"]["Enums"]["app_role"]
          student_ref?: string | null
          teacher_id?: string | null
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_members_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants: {
        Row: {
          created_at: string
          created_by: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_invitation: {
        Args: { _full_name: string; _token: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      add_review_comment: {
        Args: {
          _body: string
          _reviewer: string
          _section: string
          _token: string
        }
        Returns: undefined
      }
      create_invitation: {
        Args: {
          _days: number
          _email: string
          _note: string
          _student_ref: string
          _type: Database["public"]["Enums"]["app_role"]
        }
        Returns: {
          created_at: string
          created_by: string
          email: string | null
          expires_at: string
          id: string
          note: string
          status: string
          student_ref: string | null
          teacher_id: string | null
          tenant_id: string
          token: string
          type: Database["public"]["Enums"]["app_role"]
          used_at: string | null
          used_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "invitations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_review_link: {
        Args: { _days: number; _note: string }
        Returns: {
          created_at: string
          expires_at: string
          id: string
          note: string
          owner_id: string
          status: string
          token: string
        }
        SetofOptions: {
          from: "*"
          to: "review_links"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_tenant: {
        Args: { _full_name: string; _name: string }
        Returns: string
      }
      invitation_preview: {
        Args: { _token: string }
        Returns: {
          state: string
          tenant_name: string
          type: Database["public"]["Enums"]["app_role"]
        }[]
      }
      my_role: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["app_role"]
      }
      my_tenant_id: { Args: Record<PropertyKey, never>; Returns: string }
      review_state: { Args: { _token: string }; Returns: Json }
      revoke_invitation: { Args: { _id: string }; Returns: undefined }
      revoke_review_link: { Args: { _id: string }; Returns: undefined }
      student_lessons: { Args: Record<PropertyKey, never>; Returns: Json }
      tenant_teacher_copies: {
        Args: Record<PropertyKey, never>
        Returns: {
          files: number
          full_name: string
          saved_at: string
          students: number
          teacher_id: string
        }[]
      }
      tenant_teacher_state: { Args: { _teacher: string }; Returns: Json }
    }
    Enums: {
      app_role: "admin" | "supervisor" | "teacher" | "student"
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
      app_role: ["admin", "supervisor", "teacher", "student"],
    },
  },
} as const
