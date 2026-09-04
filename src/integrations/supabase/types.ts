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
        PostgrestVersion: "14.1"
    }
    public: {
        Tables: {
            advertisements: {
                Row: {
                    active: boolean
                    created_at: string
                    display_order: number
                    id: string
                    image_url: string
                    link_url: string | null
                }
                Insert: {
                    active?: boolean
                    created_at?: string
                    display_order?: number
                    id?: string
                    image_url: string
                    link_url?: string | null
                }
                Update: {
                    active?: boolean
                    created_at?: string
                    display_order?: number
                    id?: string
                    image_url?: string
                    link_url?: string | null
                }
                Relationships: []
            }
            delivery_settings: {
                Row: {
                    admin_override: boolean
                    dine_in_only: boolean
                    id: string
                    is_open: boolean
                    updated_at: string
                    updated_by: string | null
                }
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
            feedback: {
                Row: {
                    category: string
                    created_at: string
                    feedback_text: string
                    id: string
                }
                Insert: {
                    category: string
                    created_at?: string
                    feedback_text: string
                    id?: string
                }
                Update: {
                    category?: string
                    created_at?: string
                    feedback_text?: string
                    id?: string
                }
                Relationships: []
            }
            menu_items: {
                Row: {
                    category: string
                    created_at: string
                    id: string
                    is_available: boolean
                    is_veg: boolean
                    name: string
                    price: number
                    price_large: number | null
                    price_small: number | null
                }
                Insert: {
                    category: string
                    created_at?: string
                    id?: string
                    is_available?: boolean
                    is_veg?: boolean
                    name: string
                    price: number
                    price_large?: number | null
                    price_small?: number | null
                }
                Update: {
                    category?: string
                    created_at?: string
                    id?: string
                    is_available?: boolean
                    is_veg?: boolean
                    name?: string
                    price?: number
                    price_large?: number | null
                    price_small?: number | null
                }
                Relationships: []
            }
            profiles: {
                Row: {
                    created_at: string
                    current_streak: number
                    email: string | null
                    full_name: string | null
                    hostel: string | null
                    id: string
                    last_order_date: string | null
                    longest_streak: number
                    mobile: string | null
                    points: number
                    total_orders: number
                    total_spent: number
                    updated_at: string
                }
                Insert: {
                    created_at?: string
                    current_streak?: number
                    email?: string | null
                    full_name?: string | null
                    hostel?: string | null
                    id: string
                    last_order_date?: string | null
                    longest_streak?: number
                    mobile?: string | null
                    points?: number
                    total_orders?: number
                    total_spent?: number
                    updated_at?: string
                }
                Update: {
                    created_at?: string
                    current_streak?: number
                    email?: string | null
                    full_name?: string | null
                    hostel?: string | null
                    id?: string
                    last_order_date?: string | null
                    longest_streak?: number
                    mobile?: string | null
                    points?: number
                    total_orders?: number
                    total_spent?: number
                    updated_at?: string
                }
                Relationships: []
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
                    items: Json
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
                    items: Json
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
                    subtotal: number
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
                    items?: Json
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
            stock_status: {
                Row: {
                    id: string
                    is_available: boolean
                    item_id: string
                    item_name: string
                    updated_at: string
                    updated_by: string | null
                }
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
            user_roles: {
                Row: {
                    created_at: string
                    id: string
                    role: Database["public"]["Enums"]["app_role"]
                    user_id: string
                }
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
            [_ in never]: never
        }
        Functions: {
            get_all_users_with_roles: {
                Args: never
                Returns: {
                    created_at: string
                    email: string
                    role: Database["public"]["Enums"]["app_role"]
                    user_id: string
                }[]
            }
            get_pending_users: {
                Args: never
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
            place_order: {
                Args: {
                    p_customer_email?: string | null
                    p_customer_mobile: string
                    p_customer_name: string
                    p_customer_note?: string | null
                    p_hostel_name?: string | null
                    p_items: Json
                    p_kitchen_eta?: number | null
                    p_order_mode?: string
                    p_payment_method?: string
                    p_payment_ref?: string | null
                    p_scheduled_for?: string | null
                }
                Returns: {
                    delivery_fee: number
                    gst: number
                    order_id: string
                    subtotal: number
                    total_amount: number
                }[]
            }
            set_user_role: {
                Args: {
                    p_role?: Database["public"]["Enums"]["app_role"] | null
                    p_user_id: string
                }
                Returns: undefined
            }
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
    TableName extends DefaultSchemaTableNameOrOptions extends {
        schema: keyof DatabaseWithoutInternals
    }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
    TableName extends DefaultSchemaTableNameOrOptions extends {
        schema: keyof DatabaseWithoutInternals
    }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
    TableName extends DefaultSchemaTableNameOrOptions extends {
        schema: keyof DatabaseWithoutInternals
    }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
    EnumName extends DefaultSchemaEnumNameOrOptions extends {
        schema: keyof DatabaseWithoutInternals
    }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
    CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
        schema: keyof DatabaseWithoutInternals
    }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
            app_role: ["admin", "staff"],
        },
    },
} as const
