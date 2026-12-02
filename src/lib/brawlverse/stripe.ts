/**
 * BRAWLVERSE Stripe integration (official `stripe` SDK).
 *
 * Supports:
 * - Subscription Checkout (pre-created Price IDs OR inline `price_data` fallback)
 * - Customer Billing Portal (self-serve cancel/upgrade/invoices)
 * - Signed Webhook verification & pure event-to-entitlement mapping
 */
import Stripe from 'stripe';
import { PAID_TIERS, type TierName } from './entitlements';

let cachedStripe: Stripe | null = null;
let cachedKey = '';

export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim());
}

export function stripeWebhookConfigured(): boolean {
  return Boolean(
    process.env.STRIPE_SECRET_KEY?.trim() &&
      process.env.STRIPE_WEBHOOK_SECRET?.trim()
  );
}

export function getStripeClient(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY?.trim() || '';
  if (!key) throw new Error('STRIPE_SECRET_KEY is not configured');
  if (cachedStripe && cachedKey === key) return cachedStripe;
  cachedKey = key;
  cachedStripe = new Stripe(key);
  return cachedStripe;
}

export function activePaymentProvider(): 'stripe' | 'waffo' {
  const explicit = (process.env.NEXT_PUBLIC_PAYMENT_PROVIDER || '')
    .trim()
    .toLowerCase();
  if (explicit === 'stripe') return 'stripe';
  if (explicit === 'waffo') return 'waffo';
  return stripeConfigured() ? 'stripe' : 'waffo';
}

const TIER_CATALOG: Record<
  Exclude<TierName, 'free'>,
  { name: string; unitAmount: number; interval: 'month' | 'year' }
> = {
  ringside: {
    name: 'BRAWLVERSE Ringside Pass',
    unitAmount: 499,
    interval: 'month',
  },
  booker: {
    name: 'BRAWLVERSE Booker Pass',
    unitAmount: 1499,
    interval: 'month',
  },
  promoter: {
    name: 'BRAWLVERSE Promoter Pass',
    unitAmount: 4900,
    interval: 'month',
  },
  annual: {
    name: 'BRAWLVERSE Annual Promoter Pass',
    unitAmount: 19900,
    interval: 'year',
  },
};

export function stripePriceId(tier: string): string {
  const upper = tier.toUpperCase();
  return (
    process.env[`STRIPE_PRICE_${upper}`]?.trim() ||
    process.env[`NEXT_PUBLIC_STRIPE_PRICE_${upper}`]?.trim() ||
    ''
  );
}

export function buildStripeLineItem(
  tier: Exclude<TierName, 'free'>
): Stripe.Checkout.SessionCreateParams.LineItem {
  const priceId = stripePriceId(tier);
  if (priceId) {
    return { price: priceId, quantity: 1 };
  }
  const spec = TIER_CATALOG[tier];
  return {
    quantity: 1,
    price_data: {
      currency: 'usd',
      unit_amount: spec.unitAmount,
      recurring: { interval: spec.interval },
      product_data: {
        name: spec.name,
        description:
          'All 8 Arena Fighters, unlimited Daily Gauntlet retries, Ghost PvP & AI Post-Match Commentary.',
      },
    },
  };
}

function resolveAbsoluteUrl(pathOrUrl: string, origin: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const base = (
    origin ||
    process.env.NEXT_PUBLIC_BASE_URL ||
    'https://www.feint.tv'
  ).replace(/\/+$/, '');
  const path = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${base}${path}`;
}

export async function createStripeCheckoutSession(params: {
  tier: Exclude<TierName, 'free'>;
  identityKey: string;
  successUrl: string;
  cancelUrl?: string;
  origin?: string;
  customerId?: string;
}): Promise<{ id: string; url: string }> {
  const stripe = getStripeClient();
  const origin = params.origin || process.env.NEXT_PUBLIC_BASE_URL || '';
  const successUrl = resolveAbsoluteUrl(params.successUrl, origin);
  const cancelUrl = resolveAbsoluteUrl(
    params.cancelUrl || '/tickets?sub=cancel',
    origin
  );

  const metadata = {
    device_hash: params.identityKey,
    tier: params.tier,
  };

  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    line_items: [buildStripeLineItem(params.tier)],
    success_url: successUrl,
    cancel_url: cancelUrl,
    allow_promotion_codes: true,
    client_reference_id: params.identityKey,
    ...(params.customerId ? { customer: params.customerId } : {}),
    metadata,
    subscription_data: { metadata },
  });

  if (!session.url) {
    throw new Error('Stripe checkout session missing url');
  }
  return { id: session.id, url: session.url };
}

export async function createStripePortalSession(params: {
  customerId: string;
  returnUrl: string;
  origin?: string;
}): Promise<{ url: string }> {
  const stripe = getStripeClient();
  const returnUrl = resolveAbsoluteUrl(
    params.returnUrl,
    params.origin || process.env.NEXT_PUBLIC_BASE_URL || ''
  );
  const session = await stripe.billingPortal.sessions.create({
    customer: params.customerId,
    return_url: returnUrl,
  });
  return { url: session.url };
}

export function verifyStripeWebhook(
  rawBody: string,
  signature: string
): Stripe.Event {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim() || '';
  if (!secret) throw new Error('STRIPE_WEBHOOK_SECRET is not configured');
  if (!signature) throw new Error('missing stripe-signature header');
  const stripe = getStripeClient();
  return stripe.webhooks.constructEvent(rawBody, signature, secret);
}

export interface StripeSubUpdate {
  deviceHash: string;
  tier: TierName;
  status: 'active' | 'past_due' | 'canceled';
  customerId: string;
  subscriptionId: string;
  periodEnd: number;
}

function normalizeTier(raw: string | undefined): TierName {
  if (raw && PAID_TIERS.includes(raw as TierName)) return raw as TierName;
  return 'ringside';
}

function mapStripeStatus(
  status: string | undefined
): 'active' | 'past_due' | 'canceled' {
  if (status === 'active' || status === 'trialing') return 'active';
  if (status === 'past_due' || status === 'unpaid' || status === 'incomplete') {
    return 'past_due';
  }
  return 'canceled';
}

/**
 * Pure mapper converting a verified Stripe Event into a `subscriptions` upsert payload.
 */
export function extractStripeSubscriptionUpdate(
  event: Pick<Stripe.Event, 'type' | 'data'>
): StripeSubUpdate | null {
  const obj = event.data.object as unknown as Record<string, any>;

  if (event.type === 'checkout.session.completed') {
    const md = (obj.metadata || {}) as Record<string, string | undefined>;
    const deviceHash = String(md.device_hash || obj.client_reference_id || '');
    if (!deviceHash) return null;
    return {
      deviceHash,
      tier: normalizeTier(md.tier),
      status: 'active',
      customerId: typeof obj.customer === 'string' ? obj.customer : '',
      subscriptionId:
        typeof obj.subscription === 'string' ? obj.subscription : '',
      periodEnd: 0,
    };
  }

  if (
    event.type === 'customer.subscription.created' ||
    event.type === 'customer.subscription.updated' ||
    event.type === 'customer.subscription.deleted'
  ) {
    const md = (obj.metadata || {}) as Record<string, string | undefined>;
    const deviceHash = String(md.device_hash || '');
    if (!deviceHash) return null;
    const isDeleted = event.type === 'customer.subscription.deleted';
    const status = isDeleted ? 'canceled' : mapStripeStatus(obj.status);
    const tier: TierName =
      status === 'canceled' ? 'free' : normalizeTier(md.tier);
    const periodEnd =
      Number(obj.current_period_end) ||
      Number(obj.items?.data?.[0]?.current_period_end) ||
      0;
    return {
      deviceHash,
      tier,
      status,
      customerId: typeof obj.customer === 'string' ? obj.customer : '',
      subscriptionId: String(obj.id || ''),
      periodEnd,
    };
  }

  if (event.type === 'invoice.payment_failed') {
    const subDetails = obj.parent?.subscription_details?.metadata || {};
    const md = (obj.subscription_details?.metadata ||
      subDetails ||
      obj.metadata ||
      {}) as Record<string, string | undefined>;
    const deviceHash = String(md.device_hash || '');
    if (!deviceHash) return null;
    return {
      deviceHash,
      tier: normalizeTier(md.tier),
      status: 'past_due',
      customerId: typeof obj.customer === 'string' ? obj.customer : '',
      subscriptionId:
        typeof obj.subscription === 'string' ? obj.subscription : '',
      periodEnd: Number(obj.period_end) || 0,
    };
  }

  return null;
}
