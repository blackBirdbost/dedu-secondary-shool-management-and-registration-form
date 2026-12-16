const metaEnv = typeof import.meta !== "undefined" && import.meta.env ? import.meta.env : {};
const globalEnv = typeof window !== "undefined" && window.__DEDU_ENV__ ? window.__DEDU_ENV__ : {};

const resolvedSupabaseUrl =
  metaEnv.NEXT_PUBLIC_SUPABASE_URL ||
  metaEnv.VITE_SUPABASE_URL ||
  globalEnv.NEXT_PUBLIC_SUPABASE_URL ||
  globalEnv.VITE_SUPABASE_URL ||
  "https://hfynodswevzrtbyuiusr.supabase.co";

const resolvedSupabaseAnonKey =
  metaEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  metaEnv.VITE_SUPABASE_ANON_KEY ||
  globalEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  globalEnv.VITE_SUPABASE_ANON_KEY ||
  "sb_publishable_NwtZmQwyxVFMp8xGlRNGCg_pbWi9jCL";

export const APP_CONFIG = Object.freeze({
  schoolName: "Dedu Secondary School",
  specVersion: "v3.0",
  minViewportWidth: 360,
  minTouchTargetPx: 44,
  supabaseUrl: resolvedSupabaseUrl,
  supabaseAnonKey: resolvedSupabaseAnonKey
});
