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
      bikes: {
        Row: {
          approval_status: string
          available: boolean
          bike_photo_paths: string[]
          created_at: string
          daily_rate: number
          description: string
          helmet_included: boolean
          hourly_rate: number
          id: string
          image_url: string | null
          location: string
          model: string
          owner_id: string
          title: string
          weekend_rate: number
        }
        ComputedFields: never
        Insert: {
          approval_status?: string
          available?: boolean
          bike_photo_paths?: string[]
          created_at?: string
          daily_rate?: number
          description?: string
          helmet_included?: boolean
          hourly_rate?: number
          id?: string
          image_url?: string | null
          location?: string
          model?: string
          owner_id: string
          title: string
          weekend_rate?: number
        }
        Update: {
          approval_status?: string
          available?: boolean
          bike_photo_paths?: string[]
          created_at?: string
          daily_rate?: number
          description?: string
          helmet_included?: boolean
          hourly_rate?: number
          id?: string
          image_url?: string | null
          location?: string
          model?: string
          owner_id?: string
          title?: string
          weekend_rate?: number
        }
        Relationships: []
      }
      booking_inspections: {
        Row: {
          booking_id: string
          created_at: string
          id: string
          kind: string
          owner_id: string
          owner_note: string
          renter_id: string
          reviewed_at: string | null
          status: string
          video_path: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          created_at?: string
          id?: string
          kind: string
          owner_id: string
          owner_note?: string
          renter_id: string
          reviewed_at?: string | null
          status?: string
          video_path: string
        }
        Update: {
          booking_id?: string
          created_at?: string
          id?: string
          kind?: string
          owner_id?: string
          owner_note?: string
          renter_id?: string
          reviewed_at?: string | null
          status?: string
          video_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_inspections_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          bike_id: string
          cancelled_at: string | null
          commission: number
          completed_at: string | null
          created_at: string
          end_at: string | null
          host_payout: number
          id: string
          owner_id: string
          payment_note: string
          payment_reference: string
          payment_status: string
          payment_submitted_at: string | null
          payment_verified_at: string | null
          quantity: number
          rental_price: number
          renter_id: string
          return_note: string
          returned_at: string | null
          ride_started_at: string | null
          service_fee: number
          start_at: string
          status: string
          tier: string
          total: number
        }
        ComputedFields: never
        Insert: {
          bike_id: string
          cancelled_at?: string | null
          commission?: number
          completed_at?: string | null
          created_at?: string
          end_at?: string | null
          host_payout?: number
          id?: string
          owner_id: string
          payment_note?: string
          payment_reference?: string
          payment_status?: string
          payment_submitted_at?: string | null
          payment_verified_at?: string | null
          quantity?: number
          rental_price?: number
          renter_id: string
          return_note?: string
          returned_at?: string | null
          ride_started_at?: string | null
          service_fee?: number
          start_at: string
          status?: string
          tier: string
          total?: number
        }
        Update: {
          bike_id?: string
          cancelled_at?: string | null
          commission?: number
          completed_at?: string | null
          created_at?: string
          end_at?: string | null
          host_payout?: number
          id?: string
          owner_id?: string
          payment_note?: string
          payment_reference?: string
          payment_status?: string
          payment_submitted_at?: string | null
          payment_verified_at?: string | null
          quantity?: number
          rental_price?: number
          renter_id?: string
          return_note?: string
          returned_at?: string | null
          ride_started_at?: string | null
          service_fee?: number
          start_at?: string
          status?: string
          tier?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "bookings_bike_id_fkey"
            columns: ["bike_id"]
            isOneToOne: false
            referencedRelation: "bikes"
            referencedColumns: ["id"]
          },
        ]
      }
      cancellation_requests: {
        Row: {
          booking_id: string
          created_at: string
          details: string
          id: string
          reason: string
          requester_id: string
          review_note: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          created_at?: string
          details?: string
          id?: string
          reason: string
          requester_id: string
          review_note?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Update: {
          booking_id?: string
          created_at?: string
          details?: string
          id?: string
          reason?: string
          requester_id?: string
          review_note?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "cancellation_requests_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_acceptances: {
        Row: {
          created_at: string
          owner_id: string
          requester_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          owner_id: string
          requester_id: string
        }
        Update: {
          created_at?: string
          owner_id?: string
          requester_id?: string
        }
        Relationships: []
      }
      contact_phones: {
        Row: {
          phone: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          phone: string
          updated_at?: string
          user_id: string
        }
        Update: {
          phone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      listing_reviews: {
        Row: {
          bike_id: string
          id_checked: boolean
          id_path: string
          licence_checked: boolean
          licence_path: string
          owner_id: string
          photos_checked: boolean
          review_note: string
          reviewed_at: string | null
          reviewed_by: string | null
          submitted_at: string
        }
        ComputedFields: never
        Insert: {
          bike_id: string
          id_checked?: boolean
          id_path: string
          licence_checked?: boolean
          licence_path: string
          owner_id: string
          photos_checked?: boolean
          review_note?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          submitted_at?: string
        }
        Update: {
          bike_id?: string
          id_checked?: boolean
          id_path?: string
          licence_checked?: boolean
          licence_path?: string
          owner_id?: string
          photos_checked?: boolean
          review_note?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "listing_reviews_bike_id_fkey"
            columns: ["bike_id"]
            isOneToOne: true
            referencedRelation: "bikes"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          attachment_kind: string | null
          attachment_name: string | null
          attachment_path: string | null
          bike_id: string | null
          body: string
          created_at: string
          id: string
          inspection_id: string | null
          recipient_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          attachment_kind?: string | null
          attachment_name?: string | null
          attachment_path?: string | null
          bike_id?: string | null
          body: string
          created_at?: string
          id?: string
          inspection_id?: string | null
          recipient_id: string
          sender_id: string
        }
        Update: {
          attachment_kind?: string | null
          attachment_name?: string | null
          attachment_path?: string | null
          bike_id?: string | null
          body?: string
          created_at?: string
          id?: string
          inspection_id?: string | null
          recipient_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_bike_id_fkey"
            columns: ["bike_id"]
            isOneToOne: false
            referencedRelation: "bikes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_inspection_id_fkey"
            columns: ["inspection_id"]
            isOneToOne: false
            referencedRelation: "booking_inspections"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          bike_id: string | null
          body: string
          created_at: string
          id: string
          read: boolean
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bike_id?: string | null
          body?: string
          created_at?: string
          id?: string
          read?: boolean
          title: string
          user_id: string
        }
        Update: {
          bike_id?: string | null
          body?: string
          created_at?: string
          id?: string
          read?: boolean
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      platform_settings: {
        Row: {
          commission_pct: number
          id: number
          payment_account_number: string
          payment_account_title: string
          payment_bank: string
          payment_instructions: string
          payment_wallet: string
          security_deposit: number
          service_fee: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          commission_pct?: number
          id?: number
          payment_account_number?: string
          payment_account_title?: string
          payment_bank?: string
          payment_instructions?: string
          payment_wallet?: string
          security_deposit?: number
          service_fee?: number
          updated_at?: string
        }
        Update: {
          commission_pct?: number
          id?: number
          payment_account_number?: string
          payment_account_title?: string
          payment_bank?: string
          payment_instructions?: string
          payment_wallet?: string
          security_deposit?: number
          service_fee?: number
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string
          id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string
          id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string
          id?: string
        }
        Relationships: []
      }
      renter_verifications: {
        Row: {
          cnic_number: string
          full_name: string
          review_note: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          student_card_path: string
          student_number: string
          submitted_at: string
          university: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cnic_number: string
          full_name: string
          review_note?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          student_card_path: string
          student_number: string
          submitted_at?: string
          university: string
          user_id: string
        }
        Update: {
          cnic_number?: string
          full_name?: string
          review_note?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          student_card_path?: string
          student_number?: string
          submitted_at?: string
          university?: string
          user_id?: string
        }
        Relationships: []
      }
      terms_acceptances: {
        Row: {
          accepted_at: string
          kind: string
          user_id: string
          version: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          kind: string
          user_id: string
          version: string
        }
        Update: {
          accepted_at?: string
          kind?: string
          user_id?: string
          version?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_exists: { Args: Record<PropertyKey, never>; Returns: boolean }
      admin_revenue_report: {
        Args: { p_from: string; p_to: string }
        Returns: {
          completed_rides: number
          day: string
          host_payouts: number
          platform_revenue: number
          rental_total: number
        }[]
      }
      claim_owner_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      get_chat_phone: { Args: { p_partner: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      request_booking_cancellation: {
        Args: { p_booking_id: string; p_details?: string; p_reason: string }
        Returns: undefined
      }
      review_booking_cancellation: {
        Args: { p_approve: boolean; p_note?: string; p_request_id: string }
        Returns: undefined
      }
      review_listing: {
        Args: {
          p_approve: boolean
          p_bike_id: string
          p_id_checked: boolean
          p_licence_checked: boolean
          p_note: string
          p_photos_checked: boolean
        }
        Returns: undefined
      }
      review_renter_verification: {
        Args: { p_approve: boolean; p_note?: string; p_user_id: string }
        Returns: undefined
      }
      verify_booking_payment: {
        Args: { p_approve: boolean; p_booking_id: string; p_note: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
      app_role: ["admin", "user"],
    },
  },
} as const
