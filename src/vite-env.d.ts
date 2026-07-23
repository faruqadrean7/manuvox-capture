/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_ANON_KEY: string;
  readonly VITE_DATASET_BUCKET: string;
  readonly VITE_MODEL_URL: string;
  readonly VITE_ADMIN_PASSCODE: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
