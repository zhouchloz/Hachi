/**
 * Payment boundary. The price lives here, on the server; the browser never sends an amount.
 * MockProvider drives the whole flow locally with signed webhooks. StripeProvider is written against
 * Stripe's documented HTTP API but has NOT been run against a Stripe account.
 */
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const PRODUCT = { name: 'Full Hachi Reading', amount: 288, currency: 'usd', description: 'One pet’s complete personality reading and one owner and pet compatibility reading. One-time payment.' } as const;
export interface CheckoutRequest { readingId: string; paymentId: string; successUrl: string; cancelUrl: string }
export interface PaymentEvent { id: string; type: 'paid' | 'failed' | 'expired' | 'refunded' | 'ignored'; providerSessionId: string | null; /** Provider's payment reference (Stripe payment_intent), used to match refunds. */ paymentRef?: string | null }
export interface PaymentProvider {
  name: 'mock' | 'stripe';
  createCheckout(req: CheckoutRequest): Promise<{ providerSessionId: string; url: string }>;
  /** Verifies the signature over the raw body and normalises the event. Throws on a bad signature. */
  parseWebhook(rawBody: string, headers: Record<string, string | undefined>): PaymentEvent;
  /**
   * Optional second check before a payment is treated as paid: asks the provider for the session's current state
   * instead of trusting the event's snapshot. Returns false when the session is not paid or not ours. Throws when the
   * provider cannot be reached, so the webhook answers with an error and is retried.
   */
  confirmPaid?(providerSessionId: string, expect: { paymentId: string }): Promise<boolean>;
}
const hmac = (secret: string, data: string) => createHmac('sha256', secret).update(data).digest('hex');
const enc = new TextEncoder();
const safeEq = (a: string, b: string) => a.length === b.length && timingSafeEqual(enc.encode(a), enc.encode(b));
const TOLERANCE_S = 300;

function verifyTimestamped(header: string | undefined, rawBody: string, secret: string) {
  const parts = Object.fromEntries((header ?? '').split(',').map((p) => p.split('=') as [string, string]));
  const t = Number(parts.t);
  if (!t || !parts.v1) throw new Error('missing signature');
  if (Math.abs(Date.now() / 1000 - t) > TOLERANCE_S) throw new Error('stale signature');
  if (!safeEq(hmac(secret, `${t}.${rawBody}`), parts.v1)) throw new Error('bad signature');
}
export const signTimestamped = (rawBody: string, secret: string, t = Math.floor(Date.now() / 1000)) => `t=${t},v1=${hmac(secret, `${t}.${rawBody}`)}`;

export class MockProvider implements PaymentProvider {
  name = 'mock' as const;
  constructor(private secret: string) {}
  async createCheckout(req: CheckoutRequest) {
    const providerSessionId = 'cs_mock_' + randomBytes(12).toString('hex');
    const q = new URLSearchParams({ session: providerSessionId, success: req.successUrl, cancel: req.cancelUrl });
    return { providerSessionId, url: `/api/mock-checkout?${q}` };
  }
  parseWebhook(rawBody: string, headers: Record<string, string | undefined>): PaymentEvent {
    verifyTimestamped(headers['mock-signature'], rawBody, this.secret);
    const e = JSON.parse(rawBody);
    return { id: e.id, type: e.type, providerSessionId: e.session, paymentRef: e.session ? 'pi_' + e.session : null };
  }
  /** Builds a signed event exactly as the mock "payment service" would deliver it. */
  event(type: PaymentEvent['type'], session: string, id = 'evt_mock_' + randomBytes(8).toString('hex')) {
    const body = JSON.stringify({ id, type, session });
    return { body, headers: { 'mock-signature': signTimestamped(body, this.secret) } };
  }
}

export class StripeProvider implements PaymentProvider {
  name = 'stripe' as const;
  constructor(private secretKey: string, private webhookSecret: string, private http: typeof fetch = fetch) {}
  async confirmPaid(providerSessionId: string, expect: { paymentId: string }) {
    const res = await this.http(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(providerSessionId)}`, { headers: { Authorization: `Bearer ${this.secretKey}` } });
    if (!res.ok) throw new Error(`stripe ${res.status} while confirming the session`);
    const s = await res.json();
    if (s.payment_status !== 'paid' || s.mode !== 'payment' || s.metadata?.payment_id !== expect.paymentId) return false;
    // the price is set by this server; where Stripe reports it in USD it must be exactly the product's amount
    if (s.currency === PRODUCT.currency && s.amount_total !== PRODUCT.amount) return false;
    const conv = s.currency_conversion; // Adaptive Pricing: the customer paid in a local currency
    if (s.currency !== PRODUCT.currency && conv?.source_currency === PRODUCT.currency && conv.amount_total != null && Number(conv.amount_total) !== PRODUCT.amount) return false;
    return true;
  }
  async createCheckout(req: CheckoutRequest) {
    const form = new URLSearchParams({
      mode: 'payment', success_url: req.successUrl, cancel_url: req.cancelUrl, client_reference_id: req.readingId,
      'metadata[payment_id]': req.paymentId, 'metadata[reading_id]': req.readingId,
      'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': PRODUCT.currency, 'line_items[0][price_data][unit_amount]': String(PRODUCT.amount),
      'line_items[0][price_data][product_data][name]': PRODUCT.name, 'line_items[0][price_data][product_data][description]': PRODUCT.description,
      // payment methods are not listed here: Stripe offers what the account has enabled (cards, Apple Pay, Alipay where eligible)
    });
    const res = await this.http('https://api.stripe.com/v1/checkout/sessions', { method: 'POST', headers: { Authorization: `Bearer ${this.secretKey}`, 'Content-Type': 'application/x-www-form-urlencoded', 'Idempotency-Key': req.paymentId }, body: form });
    const json = await res.json();
    if (!res.ok) throw new Error(`stripe ${res.status}: ${json?.error?.message ?? 'error'}`);
    return { providerSessionId: json.id as string, url: json.url as string };
  }
  parseWebhook(rawBody: string, headers: Record<string, string | undefined>): PaymentEvent {
    verifyTimestamped(headers['stripe-signature'], rawBody, this.webhookSecret);
    const e = JSON.parse(rawBody);
    const o = e.data?.object ?? {};
    switch (e.type) {
      case 'checkout.session.completed': return { id: e.id, type: o.payment_status === 'paid' ? 'paid' : 'ignored', providerSessionId: o.id, paymentRef: o.payment_intent ?? null }; // unpaid here means a delayed method; wait for async_payment_succeeded
      case 'checkout.session.async_payment_succeeded': return { id: e.id, type: 'paid', providerSessionId: o.id, paymentRef: o.payment_intent ?? null };
      case 'checkout.session.async_payment_failed': return { id: e.id, type: 'failed', providerSessionId: o.id };
      case 'checkout.session.expired': return { id: e.id, type: 'expired', providerSessionId: o.id };
      // refunds arrive on the charge and are matched by payment_intent, saved when the session was paid
      case 'charge.refunded': return { id: e.id, type: 'refunded', providerSessionId: null, paymentRef: o.payment_intent ?? null };
      default: return { id: e.id, type: 'ignored', providerSessionId: null };
    }
  }
}
