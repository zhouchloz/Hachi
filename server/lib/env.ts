import { MemoryStore, SupabaseStore, type Store } from './store';
import type { Env } from './app';

let cached: Env | null = null;
/** Reads configuration from environment variables. See .env.example. Secrets never reach the browser bundle. */
export function getEnv(): Env {
  if (cached) return cached;
  const e = process.env;
  const production = e.VERCEL_ENV === 'production' || e.HACHI_ENV === 'production';
  const store: Store = e.SUPABASE_URL && (e.SUPABASE_SECRET_KEY || e.SUPABASE_SERVICE_ROLE_KEY) ? new SupabaseStore(e.SUPABASE_URL, (e.SUPABASE_SECRET_KEY || e.SUPABASE_SERVICE_ROLE_KEY)!) : new MemoryStore(e.HACHI_DATA_FILE || undefined);
  if (production && !(store instanceof SupabaseStore)) throw new Error('A persistent database (SUPABASE_URL, SUPABASE_SECRET_KEY) is required in production');
  cached = { store };
  return cached;
}
