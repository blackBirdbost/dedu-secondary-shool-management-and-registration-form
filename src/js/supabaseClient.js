import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { APP_CONFIG } from "./config.js";

if (!APP_CONFIG.supabaseUrl || !APP_CONFIG.supabaseAnonKey) {
  throw new Error("Missing Supabase URL or anon key in src/js/config.js");
}

export const supabase = createClient(APP_CONFIG.supabaseUrl, APP_CONFIG.supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true
  }
});
