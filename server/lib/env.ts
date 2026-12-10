import { MemoryStore, SupabaseStore, type Store } from './store';
import { MockProvider, StripeProvider, type PaymentProvider } from './payments';
import type { Env } from './app';

let cached: Env | null = null;
/** Reads configuration from environment variables. See .env.example. Secrets never reach the browser bundle. */
export function getEnv(): Env {
  if (cached) return cached;
  const e = process.env;
  const production = e.VERCEL_ENV === 'production' || e.HACHI_ENV === 'production';
  const store: Store = e.SUPABASE_URL && (e.SUPABASE_SECRET_KEY || e.SUPABASE_SERVICE_ROLE_KEY) ? new SupabaseStore(e.SUPABASE_URL, (e.SUPABASE_SECRET_KEY || e.SUPABASE_SERVICE_ROLE_KEY)!) : new MemoryStore(e.HACHI_DATA_FILE || undefined);
  let payments: PaymentProvider;
  if (e.PAYMENT_PROVIDER === 'stripe') {
    if (!e.STRIPE_SECRET_KEY || !e.STRIPE_WEBHOOK_SECRET) throw new Error('PAYMENT_PROVIDER=stripe needs STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET');
    if (e.STRIPE_SECRET_KEY.startsWith('sk_live_') && e.STRIPE_LIVE_APPROVED !== 'yes') throw new Error('Live Stripe key found but STRIPE_LIVE_APPROVED is not "yes". Live payments stay off until explicitly approved.');
    payments = new StripeProvider(e.STRIPE_SECRET_KEY, e.STRIPE_WEBHOOK_SECRET);
  } else payments = new MockProvider(e.MOCK_WEBHOOK_SECRET || 'dev-only-mock-webhook-secret');
  if (production && !e.RECOVERY_CODE_SECRET) throw new Error('RECOVERY_CODE_SECRET is required in production');
  if (production && !(store instanceof SupabaseStore)) throw new Error('A persistent database (SUPABASE_URL, SUPABASE_SECRET_KEY) is required in production');
  cached = { store, payments, recoverySecret: e.RECOVERY_CODE_SECRET || 'dev-only-recovery-secret', allowMock: !production };
  return cached;
}
