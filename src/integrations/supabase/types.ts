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
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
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
  public: {
    Tables: {
      delivery_settings: {
        Row: {
          admin_override: boolean
          dine_in_only: boolean
          id: string
          is_open: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          admin_override?: boolean
          dine_in_only?: boolean
          id?: string
          is_open?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          admin_override?: boolean
          dine_in_only?: boolean
          id?: string
          is_open?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      menu_categories: {
        Row: {
          created_at: string
          icon: string
          id: string
          menu: string
          name: string
          sort_order: number
          station: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icon?: string
          id: string
          menu?: string
          name: string
          sort_order?: number
          station?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          icon?: string
          id?: string
          menu?: string
          name?: string
          sort_order?: number
          station?: string
          updated_at?: string
        }
        Relationships: []
      }
      menu_item_addons: {
        Row: {
          created_at: string
          id: string
          is_available: boolean
          is_veg: boolean
          menu_item_id: string
          name: string
          price: number
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_available?: boolean
          is_veg?: boolean
          menu_item_id: string
          name: string
          price: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_available?: boolean
          is_veg?: boolean
          menu_item_id?: string
          name?: string
          price?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_item_addons_menu_item_id_fkey"
            columns: ["menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_item_variants: {
        Row: {
          created_at: string
          diet: string | null
          id: string
          menu_item_id: string
          name: string
          price: number
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          diet?: string | null
          id?: string
          menu_item_id: string
          name: string
          price: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          diet?: string | null
          id?: string
          menu_item_id?: string
          name?: string
          price?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_item_variants_menu_item_id_fkey"
            columns: ["menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_items: {
        Row: {
          category: string | null
          created_at: string
          diet: string
          id: string
          is_available: boolean
          is_recommended: boolean
          is_veg: boolean
          name: string
          price: number
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          diet: string
          id?: string
          is_available?: boolean
          is_recommended?: boolean
          is_veg?: boolean
          name: string
          price?: number
        }
        Update: {
          category?: string | null
          created_at?: string
          diet?: string
          id?: string
          is_available?: boolean
          is_recommended?: boolean
          is_veg?: boolean
          name?: string
          price?: number
        }
        Relationships: [
          {
            foreignKeyName: "menu_items_category_fkey"
            columns: ["category"]
            isOneToOne: false
            referencedRelation: "menu_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      merch_interest: {
        Row: {
          created_at: string
          id: string
          mobile: string
          name: string | null
          product_id: string
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mobile: string
          name?: string | null
          product_id: string
          variant_id: string
        }
        Update: {
          created_at?: string
          id?: string
          mobile?: string
          name?: string | null
          product_id?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "merch_interest_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "merch_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "merch_interest_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "merch_sku_overview"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "merch_interest_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "merch_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      merch_order_items: {
        Row: {
          id: string
          order_id: string
          product_id: string | null
          product_name: string
          quantity: number
          unit_price: number
          variant_id: string | null
          variant_label: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          order_id: string
          product_id?: string | null
          product_name: string
          quantity: number
          unit_price: number
          variant_id?: string | null
          variant_label: string
        }
        Update: {
          id?: string
          order_id?: string
          product_id?: string | null
          product_name?: string
          quantity?: number
          unit_price?: number
          variant_id?: string | null
          variant_label?: string
        }
        Relationships: [
          {
            foreignKeyName: "merch_order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "merch_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "merch_order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "merch_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "merch_order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "merch_sku_overview"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "merch_order_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "merch_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      merch_orders: {
        Row: {
          created_at: string
          customer_email: string | null
          customer_mobile: string
          customer_name: string
          customer_note: string | null
          id: string
          payment_method: string
          payment_ref: string | null
          payment_status: string
          payment_verified_at: string | null
          payment_verified_by: string | null
          reserved_until: string
          status: string
          status_updated_at: string
          total_amount: number
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_email?: string | null
          customer_mobile: string
          customer_name: string
          customer_note?: string | null
          id?: string
          payment_method?: string
          payment_ref?: string | null
          payment_status?: string
          payment_verified_at?: string | null
          payment_verified_by?: string | null
          reserved_until: string
          status?: string
          status_updated_at?: string
          total_amount?: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          customer_email?: string | null
          customer_mobile?: string
          customer_name?: string
          customer_note?: string | null
          id?: string
          payment_method?: string
          payment_ref?: string | null
          payment_status?: string
          payment_verified_at?: string | null
          payment_verified_by?: string | null
          reserved_until?: string
          status?: string
          status_updated_at?: string
          total_amount?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      merch_products: {
        Row: {
          arrival_note: string | null
          base_price: number
          created_at: string
          description: string | null
          expected_arrival: string | null
          id: string
          image_paths: string[]
          is_active: boolean
          is_combo: boolean
          name: string
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          arrival_note?: string | null
          base_price: number
          created_at?: string
          description?: string | null
          expected_arrival?: string | null
          id?: string
          image_paths?: string[]
          is_active?: boolean
          is_combo?: boolean
          name: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          arrival_note?: string | null
          base_price?: number
          created_at?: string
          description?: string | null
          expected_arrival?: string | null
          id?: string
          image_paths?: string[]
          is_active?: boolean
          is_combo?: boolean
          name?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      merch_variants: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          label: string
          price_override: number | null
          product_id: string
          sort_order: number
          stock: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          label: string
          price_override?: number | null
          product_id: string
          sort_order?: number
          stock?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          label?: string
          price_override?: number | null
          product_id?: string
          sort_order?: number
          stock?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "merch_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "merch_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "merch_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "merch_sku_overview"
            referencedColumns: ["product_id"]
          },
        ]
      }
      orders: {
        Row: {
          created_at: string
          customer_email: string | null
          customer_mobile: string
          customer_name: string
          customer_note: string | null
          delivery_fee: number
          gst: number
          hostel_name: string
          id: string
          items: NonNullable<Json>
          kitchen_eta: number | null
          order_mode: string
          payment_method: string | null
          payment_ref: string | null
          payment_status: string
          payment_verified_at: string | null
          payment_verified_by: string | null
          scheduled_for: string | null
          status: string
          status_updated_at: string
          subtotal: number
          total_amount: number
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_email?: string | null
          customer_mobile: string
          customer_name: string
          customer_note?: string | null
          delivery_fee?: number
          gst?: number
          hostel_name: string
          id?: string
          items: NonNullable<Json>
          kitchen_eta?: number | null
          order_mode?: string
          payment_method?: string | null
          payment_ref?: string | null
          payment_status?: string
          payment_verified_at?: string | null
          payment_verified_by?: string | null
          scheduled_for?: string | null
          status?: string
          status_updated_at?: string
          subtotal?: number
          total_amount: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          customer_email?: string | null
          customer_mobile?: string
          customer_name?: string
          customer_note?: string | null
          delivery_fee?: number
          gst?: number
          hostel_name?: string
          id?: string
          items?: NonNullable<Json>
          kitchen_eta?: number | null
          order_mode?: string
          payment_method?: string | null
          payment_ref?: string | null
          payment_status?: string
          payment_verified_at?: string | null
          payment_verified_by?: string | null
          scheduled_for?: string | null
          status?: string
          status_updated_at?: string
          subtotal?: number
          total_amount?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string | null
          hostel: string | null
          id: string
          mobile: string | null
          total_orders: number
          total_spent: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          hostel?: string | null
          id: string
          mobile?: string | null
          total_orders?: number
          total_spent?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          hostel?: string | null
          id?: string
          mobile?: string | null
          total_orders?: number
          total_spent?: number
          updated_at?: string
        }
        Relationships: []
      }
      stock_status: {
        Row: {
          id: string
          is_available: boolean
          item_id: string
          item_name: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          is_available?: boolean
          item_id: string
          item_name: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: string
          is_available?: boolean
          item_id?: string
          item_name?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      track_attempts: {
        Row: {
          attempted_at: string
          mobile: string
        }
        ComputedFields: never
        Insert: {
          attempted_at?: string
          mobile: string
        }
        Update: {
          attempted_at?: string
          mobile?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      merch_sku_overview: {
        Row: {
          arrival_note: string | null
          base_price: number | null
          cover_path: string | null
          expected_arrival: string | null
          interested: number | null
          is_active: boolean | null
          name: string | null
          on_hand: number | null
          product_id: string | null
          reserved: number | null
          slug: string | null
          sold: number | null
          variants: Json | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      expire_stale_merch_orders: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_all_users_with_roles: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          email: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }[]
      }
      get_pending_users: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          email: string
          user_id: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_merch_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      place_merch_order: {
        Args: {
          p_customer_email: string
          p_customer_mobile: string
          p_customer_name: string
          p_customer_note: string
          p_items: Json
        }
        Returns: {
          order_id: string
          reserved_until: string
          total_amount: number
        }[]
      }
      place_order: {
        Args: {
          p_customer_email?: string
          p_customer_mobile: string
          p_customer_name: string
          p_customer_note?: string
          p_hostel_name?: string
          p_items: Json
          p_kitchen_eta?: number
          p_order_mode?: string
          p_payment_method?: string
          p_payment_ref?: string
          p_scheduled_for?: string
        }
        Returns: {
          delivery_fee: number
          gst: number
          order_id: string
          subtotal: number
          total_amount: number
        }[]
      }
      receive_merch_stock: {
        Args: { p_quantity: number; p_variant_id: string }
        Returns: number
      }
      set_merch_arrival: {
        Args: {
          p_expected_arrival: string
          p_note?: string
          p_product_id: string
        }
        Returns: undefined
      }
      set_user_role: {
        Args: {
          p_role?: Database["public"]["Enums"]["app_role"]
          p_user_id: string
        }
        Returns: undefined
      }
      show_merch_interest: {
        Args: { p_mobile: string; p_name?: string; p_variant_id: string }
        Returns: boolean
      }
      submit_merch_payment: {
        Args: { p_mobile: string; p_order_id: string; p_payment_ref?: string }
        Returns: {
          payment_status: string
          status: string
        }[]
      }
      track_order: { Args: { p_code: string; p_mobile: string }; Returns: Json }
    }
    Enums: {
      app_role: "admin" | "staff"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      app_role: ["admin", "staff"],
    },
  },
} as const
