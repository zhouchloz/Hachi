/**
 * Persistence boundary. Two implementations: MemoryStore (development, tests, the mock deployment)
 * and SupabaseStore (production; talks to Supabase's REST API with the service-role key, server-side only).
 * Schema: supabase/migrations/0001_init.sql.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export interface PillarIn { status: 'ok' | 'uncertain' | 'unavailable'; ganzhi?: string; candidates?: string[] }
export type ChartIn = Record<'year' | 'month' | 'day' | 'hour', PillarIn>;
export interface ReadingRow {
  id: string; species: 'dog' | 'cat' | 'other'; pet_name: string; owner_name: string;
  pet_chart: ChartIn | null; owner_chart: ChartIn | null;
  compat_archetype: string | null; compat_score: number | null; method_version: string | null; library_version: string | null;
  pet_corrections: number; owner_corrections: number; created_at: string; updated_at: string;
}
export interface SessionRow { token_hash: string; reading_id: string; created_at: string }
export interface PaymentRow { id: string; reading_id: string; provider: string; provider_session_id: string; provider_payment_ref: string | null; status: 'pending' | 'paid' | 'failed' | 'expired' | 'refunded'; amount: number; currency: string; created_at: string; updated_at: string }
export interface EntitlementRow { reading_id: string; status: 'active' | 'revoked'; payment_id: string; recovery_hash: string; granted_at: string; revoked_at: string | null }

export interface Store {
  readonly kind: 'memory' | 'supabase';
  putSession(s: SessionRow): Promise<void>;
  getSession(tokenHash: string): Promise<SessionRow | null>;
  putReading(r: ReadingRow): Promise<void>;
  getReading(id: string): Promise<ReadingRow | null>;
  putPayment(p: PaymentRow): Promise<void>;
  getPaymentBySession(providerSessionId: string): Promise<PaymentRow | null>;
  getPaymentByRef(ref: string): Promise<PaymentRow | null>;
  /** Records a webhook event id. Resolves false if it was already recorded (duplicate delivery). */
  claimEvent(eventId: string): Promise<boolean>;
  putEntitlement(e: EntitlementRow): Promise<void>;
  getEntitlement(readingId: string): Promise<EntitlementRow | null>;
  getEntitlementByRecoveryHash(hash: string): Promise<EntitlementRow | null>;
}

interface Dump { sessions: Record<string, SessionRow>; readings: Record<string, ReadingRow>; payments: Record<string, PaymentRow>; events: string[]; entitlements: Record<string, EntitlementRow> }
export class MemoryStore implements Store {
  readonly kind = 'memory' as const;
  private d: Dump = { sessions: {}, readings: {}, payments: {}, events: [], entitlements: {} };
  constructor(private file?: string) {
    if (file && existsSync(file)) { try { this.d = JSON.parse(readFileSync(file, 'utf8')); } catch { /* start empty */ } }
  }
  private save() { if (this.file) { mkdirSync(dirname(this.file), { recursive: true }); writeFileSync(this.file, JSON.stringify(this.d)); } }
  async putSession(s: SessionRow) { this.d.sessions[s.token_hash] = s; this.save(); }
  async getSession(h: string) { return this.d.sessions[h] ?? null; }
  async putReading(r: ReadingRow) { this.d.readings[r.id] = structuredClone(r); this.save(); }
  async getReading(id: string) { const r = this.d.readings[id]; return r ? structuredClone(r) : null; }
  async putPayment(p: PaymentRow) { this.d.payments[p.id] = { ...p }; this.save(); }
  async getPaymentBySession(sid: string) { return Object.values(this.d.payments).find((p) => p.provider_session_id === sid) ?? null; }
  async getPaymentByRef(ref: string) { return Object.values(this.d.payments).find((p) => p.provider_payment_ref === ref) ?? null; }
  async claimEvent(id: string) { if (this.d.events.includes(id)) return false; this.d.events.push(id); this.save(); return true; }
  async putEntitlement(e: EntitlementRow) { this.d.entitlements[e.reading_id] = { ...e }; this.save(); }
  async getEntitlement(id: string) { return this.d.entitlements[id] ?? null; }
  async getEntitlementByRecoveryHash(h: string) { return Object.values(this.d.entitlements).find((e) => e.recovery_hash === h) ?? null; }
}

/** Supabase over PostgREST. NOT exercised by the automated tests: no Supabase project was available. */
export class SupabaseStore implements Store {
  readonly kind = 'supabase' as const;
  constructor(private url: string, private key: string) {}
  // New secret keys (sb_secret_...) go in the apikey header alone; legacy service_role JWTs are also sent as a bearer token.
  private async q(path: string, init: RequestInit = {}) {
    const res = await fetch(`${this.url}/rest/v1/${path}`, { ...init, headers: { apikey: this.key, ...(this.key.startsWith('eyJ') ? { Authorization: `Bearer ${this.key}` } : {}), 'Content-Type': 'application/json', ...(init.headers ?? {}) } });
    if (!res.ok && res.status !== 409) throw new Error(`store ${res.status}: ${await res.text()}`);
    return res;
  }
  private async one<T>(table: string, col: string, val: string): Promise<T | null> { const r = await (await this.q(`${table}?${col}=eq.${encodeURIComponent(val)}&limit=1`)).json(); return r[0] ?? null; }
  private upsert(table: string, row: unknown, conflict: string) { return this.q(`${table}?on_conflict=${conflict}`, { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(row) }).then(() => undefined); }
  putSession(s: SessionRow) { return this.upsert('reading_sessions', s, 'token_hash'); }
  getSession(h: string) { return this.one<SessionRow>('reading_sessions', 'token_hash', h); }
  putReading(r: ReadingRow) { return this.upsert('readings', r, 'id'); }
  getReading(id: string) { return this.one<ReadingRow>('readings', 'id', id); }
  putPayment(p: PaymentRow) { return this.upsert('payments', p, 'id'); }
  getPaymentBySession(sid: string) { return this.one<PaymentRow>('payments', 'provider_session_id', sid); }
  getPaymentByRef(ref: string) { return this.one<PaymentRow>('payments', 'provider_payment_ref', ref); }
  async claimEvent(id: string) { const res = await this.q('webhook_events', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ event_id: id }) }); return res.status !== 409; }
  putEntitlement(e: EntitlementRow) { return this.upsert('entitlements', e, 'reading_id'); }
  getEntitlement(id: string) { return this.one<EntitlementRow>('entitlements', 'reading_id', id); }
  getEntitlementByRecoveryHash(h: string) { return this.one<EntitlementRow>('entitlements', 'recovery_hash', h); }
}
