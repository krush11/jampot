/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_PROJECT_ID?: string;
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string;
  readonly VITE_CAFE_UPI_ID?: string;
  readonly VITE_CAFE_UPI_NAME?: string;
  readonly VITE_OWNER_WHATSAPP?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
