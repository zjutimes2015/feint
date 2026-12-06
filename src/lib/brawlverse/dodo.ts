/**
 * Dodo Payments integration for FEINT / AI Boxing Coach memberships.
 * Uses the official `dodopayments` SDK for Checkout Sessions & Customer Portal,
 * and `standardwebhooks` for cryptographic webhook verification.
 */
import DodoPayments from 'dodopayments';
import { Webhook } from 'standardwebhooks';
import type { TierName } from '@/lib/brawlverse/entitlements';

export type DodoEnvironment = 'test_mode' | 'live_mode';

export function dodoEnvironment(): DodoEnvironment {
  const raw = (process.env.DODO_PAYMENTS_ENVIRONMENT || 'live_mode')
    .trim()
    .toLowerCase();
  return raw === 'test_mode' || raw === 'test' ? 'test_mode' : 'live_mode';
}

export function dodoConfigured(): boolean {
  return Boolean(process.env.DODO_PAYMENTS_API_KEY?.trim());
}

export function dodoWebhookSecret(): string {
  return (process.env.DODO_PAYMENTS_WEBHOOK_SECRET || '').trim();
}

export function dodoProductId(tier: string): string {
  const map: Record<string, string | undefined> = {
    ringside:
      process.env.DODO_PRODUCT_ID_RINGSIDE ||
      process.env.NEXT_PUBLIC_DODO_PRODUCT_RINGSIDE,
    booker:
      process.env.DODO_PRODUCT_ID_BOOKER ||
      process.env.NEXT_PUBLIC_DODO_PRODUCT_BOOKER,
    promoter:
      process.env.DODO_PRODUCT_ID_PROMOTER ||
      process.env.NEXT_PUBLIC_DODO_PRODUCT_PROMOTER,
    annual:
      process.env.DODO_PRODUCT_ID_ANNUAL ||
      process.env.NEXT_PUBLIC_DODO_PRODUCT_ANNUAL,
  };
  return (map[tier] || '').trim();
}

export function getDodoClient(): DodoPayments {
  const apiKey = process.env.DODO_PAYMENTS_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('DODO_PAYMENTS_API_KEY is not configured');
  }
  return new DodoPayments({
    bearerToken: apiKey,
    environment: dodoEnvironment(),
  });
}

function resolveReturnUrl(url: string, origin: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  const cleanOrigin = origin.replace(/\/+$/, '');
  const cleanPath = url.startsWith('/') ? url : `/${url}`;
  return `${cleanOrigin}${cleanPath}`;
}

export interface DodoCheckoutInput {
  tier: Exclude<TierName, 'free'>;
  identityKey: string;
  returnUrl: string;
  origin: string;
  customerEmail?: string;
  customerName?: string;
}

export async function createDodoCheckoutSession(
  input: DodoCheckoutInput
): Promise<{ session_id: string; checkout_url: string }> {
  const productId = dodoProductId(input.tier);
  if (!productId) {
    throw new Error(
      `Dodo Payments product ID not configured for tier "${input.tier}" (set DODO_PRODUCT_ID_${input.tier.toUpperCase()})`
    );
  }

  const client = getDodoClient();
  const session = await client.checkoutSessions.create({
    product_cart: [{ product_id: productId, quantity: 1 }],
    return_url: resolveReturnUrl(input.returnUrl, input.origin),
    customer: input.customerEmail
      ? {
          email: input.customerEmail,
          name: input.customerName || undefined,
        }
      : undefined,
    metadata: {
      device_hash: input.identityKey,
      tier: input.tier,
      source: 'feint-boxing-coach',
    },
  });

  if (!session.checkout_url) {
    throw new Error('Dodo Payments did not return a checkout_url');
  }

  return {
    session_id: session.session_id,
    checkout_url: session.checkout_url,
  };
}

export async function createDodoPortalSession(input: {
  customerId: string;
}): Promise<{ url: string }> {
  const client = getDodoClient();
  const portal = await client.customers.customerPortal.create(
    input.customerId,
    {}
  );
  if (!portal.link) {
    throw new Error('Dodo Payments did not return a customer portal link');
  }
  return { url: portal.link };
}

export interface DodoWebhookEvent {
  type: string;
  business_id?: string;
  timestamp?: string;
  data?: {
    subscription_id?: string;
    payment_id?: string;
    customer?: { customer_id?: string; email?: string; name?: string };
    metadata?: Record<string, string>;
    status?: string;
    next_billing_date?: string;
    product_id?: string;
  };
}

export function verifyDodoWebhook(
  rawBody: string,
  headers: {
    'webhook-id': string;
    'webhook-timestamp': string;
    'webhook-signature': string;
  },
  secretOverride?: string
): DodoWebhookEvent {
  const secret = (secretOverride ?? dodoWebhookSecret()).trim();
  if (!secret) {
    throw new Error('DODO_PAYMENTS_WEBHOOK_SECRET is not configured');
  }
  const wh = new Webhook(secret);
  return wh.verify(rawBody, headers) as DodoWebhookEvent;
}

export function tierFromDodoProductId(productId?: string): TierName | null {
  if (!productId) return null;
  for (const tier of ['ringside', 'booker', 'promoter', 'annual'] as const) {
    if (dodoProductId(tier) === productId) return tier;
  }
  return null;
}

export function mapDodoEventToSubscription(event: DodoWebhookEvent): {
  deviceHash: string;
  tier: TierName;
  status: 'active' | 'canceled';
  customerId: string;
  subscriptionId: string;
  periodEnd: number;
} | null {
  const data = event.data;
  if (!data) return null;

  const meta = data.metadata ?? {};
  const deviceHash = (meta.device_hash || '').trim();
  if (!deviceHash) return null;

  const rawTier = (
    meta.tier ||
    tierFromDodoProductId(data.product_id) ||
    'ringside'
  ).trim();
  const tier = (
    ['ringside', 'booker', 'promoter', 'annual'].includes(rawTier)
      ? rawTier
      : 'ringside'
  ) as TierName;

  const isCancel =
    event.type === 'subscription.cancelled' ||
    event.type === 'subscription.expired' ||
    event.type === 'subscription.failed' ||
    data.status === 'cancelled' ||
    data.status === 'expired';

  const isActivate =
    event.type === 'subscription.active' ||
    event.type === 'subscription.renewed' ||
    event.type === 'payment.succeeded';

  if (!isCancel && !isActivate) return null;

  const nextBillingMs = data.next_billing_date
    ? Date.parse(data.next_billing_date)
    : Number.NaN;
  const fallbackDuration = tier === 'annual' ? 365 * 86400 : 32 * 86400;
  const periodEnd = Number.isFinite(nextBillingMs)
    ? Math.floor(nextBillingMs / 1000)
    : Math.floor(Date.now() / 1000) + fallbackDuration;

  return {
    deviceHash,
    tier: isCancel ? 'free' : tier,
    status: isCancel ? 'canceled' : 'active',
    customerId: data.customer?.customer_id || '',
    subscriptionId: data.subscription_id || data.payment_id || '',
    periodEnd: isCancel ? Math.floor(Date.now() / 1000) : periodEnd,
  };
}
