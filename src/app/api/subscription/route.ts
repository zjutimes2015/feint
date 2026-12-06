/** 订阅：状态查询 + Dodo Payments（主）/ Stripe / Waffo 收银台 + 自助账单门户。 */
import { qOne } from '@/lib/brawlverse/db';
import {
  createDodoCheckoutSession,
  createDodoPortalSession,
  dodoConfigured,
} from '@/lib/brawlverse/dodo';
import {
  PAID_TIERS,
  TIERS,
  entitlements,
  type TierName,
} from '@/lib/brawlverse/entitlements';
import { json, opOf, preflight, readJson } from '@/lib/brawlverse/http';
import { resolveIdentity } from '@/lib/brawlverse/identity';
import {
  activePaymentProvider,
  createStripeCheckoutSession,
  createStripePortalSession,
  stripeConfigured,
} from '@/lib/brawlverse/stripe';
import {
  createCheckoutSession,
  productId,
  waffoConfigured,
} from '@/lib/brawlverse/waffo';

function resolvedProvider(): 'dodo' | 'stripe' | 'waffo' {
  const configured = (process.env.NEXT_PUBLIC_PAYMENT_PROVIDER || 'dodo')
    .trim()
    .toLowerCase();
  if (configured === 'dodo' || dodoConfigured()) return 'dodo';
  return activePaymentProvider();
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(req: Request) {
  return preflight(req);
}

export async function GET(req: Request) {
  const op = opOf(req);
  // P1-7:公开的权益对照表。价格与权益同源(TIERS),不靠文案各写一份。
  if (op === 'tiers') {
    return json(
      {
        tiers: Object.entries(TIERS).map(([name, v]) => ({
          name,
          price_monthly: v.price_monthly,
          price_yearly: (v as any).price_yearly ?? 0,
          perks: {
            vote_weight: v.vote_weight,
            early_access: v.early_access,
            led_name: v.led_name,
            booker_night: v.booker_night,
            fantasy: v.fantasy,
            arena_all_fighters: v.arena_all_fighters,
            arena_daily_attempts: v.arena_daily_attempts,
            arena_daily_matches: v.arena_daily_matches,
            arena_ai_commentary: v.arena_ai_commentary,
          },
        })),
      },
      200,
      req
    );
  }
  if (op !== 'status') return json({ error: 'unknown op' }, 400, req);

  const deviceId = new URL(req.url).searchParams.get('device_id') || '';
  // 双轨身份:登录用户免 device_id,游客用设备指纹
  const identity = await resolveIdentity(req, deviceId);
  if (!identity) {
    return json({ error: 'device_id required' }, 400, req);
  }

  const e = await entitlements(identity.key);
  const subRow = await qOne<{
    stripe_customer_id: string;
    dodo_customer_id: string;
  }>(
    'SELECT stripe_customer_id, dodo_customer_id FROM subscriptions WHERE device_hash = $1',
    [identity.key]
  );
  const tiers: Record<string, { price_monthly: number }> = {};
  for (const [k, v] of Object.entries(TIERS))
    tiers[k] = { price_monthly: v.price_monthly };

  return json(
    {
      entitlements: e,
      tiers,
      provider: resolvedProvider(),
      can_manage_billing: Boolean(
        subRow?.dodo_customer_id || subRow?.stripe_customer_id
      ),
    },
    200,
    req
  );
}

export async function POST(req: Request) {
  const op = opOf(req);
  if (op !== 'checkout' && op !== 'portal') {
    return json({ error: 'unknown op' }, 400, req);
  }

  let v: Record<string, any>;
  try {
    v = await readJson(req);
  } catch {
    return json({ error: 'bad json' }, 400, req);
  }

  // 双轨身份:登录用户用账号,游客用设备指纹;metadata 写身份键,webhook 据此开通
  const identity = await resolveIdentity(req, String(v.device_id ?? ''));
  if (!identity) {
    return json({ error: 'device_id required' }, 400, req);
  }

  const origin = new URL(req.url).origin;

  // --- Customer Billing Portal（Dodo Payments 优先，兼容 Stripe） ---
  if (op === 'portal') {
    const sub = await qOne<{
      stripe_customer_id: string;
      dodo_customer_id: string;
    }>(
      'SELECT stripe_customer_id, dodo_customer_id FROM subscriptions WHERE device_hash = $1',
      [identity.key]
    );
    if (sub?.dodo_customer_id && dodoConfigured()) {
      try {
        const portal = await createDodoPortalSession({
          customerId: sub.dodo_customer_id,
        });
        return json({ ok: true, provider: 'dodo', url: portal.url }, 200, req);
      } catch (e: any) {
        return json(
          {
            error:
              'dodo portal error: ' + String(e?.message ?? e).slice(0, 200),
          },
          502,
          req
        );
      }
    }
    if (!stripeConfigured()) {
      return json(
        {
          error:
            'billing portal not configured (set DODO_PAYMENTS_API_KEY or STRIPE_SECRET_KEY)',
        },
        501,
        req
      );
    }
    if (!sub?.stripe_customer_id) {
      return json({ error: 'no active billing customer found' }, 404, req);
    }
    try {
      const portal = await createStripePortalSession({
        customerId: sub.stripe_customer_id,
        returnUrl: String(v.return_url || '/tickets'),
        origin,
      });
      return json({ ok: true, provider: 'stripe', url: portal.url }, 200, req);
    } catch (e: any) {
      return json(
        {
          error:
            'stripe portal error: ' + String(e?.message ?? e).slice(0, 200),
        },
        502,
        req
      );
    }
  }

  // --- Checkout ---
  const tier = String(v.tier || '').trim();
  if (!PAID_TIERS.includes(tier as any)) {
    return json(
      { error: 'tier must be ringside|booker|promoter|annual' },
      400,
      req
    );
  }

  const requestedProvider = String(v.provider || '')
    .trim()
    .toLowerCase();
  const successUrl: string = v.success_url || '/coach?sub=ok';

  // Dodo Payments is the primary payment gateway
  const useDodo =
    requestedProvider === 'dodo' ||
    (!requestedProvider && resolvedProvider() === 'dodo');

  if (useDodo) {
    if (!dodoConfigured()) {
      return json(
        {
          error:
            'Dodo Payments not configured (set DODO_PAYMENTS_API_KEY & DODO_PRODUCT_ID_*)',
        },
        501,
        req
      );
    }
    try {
      const session = await createDodoCheckoutSession({
        tier: tier as Exclude<TierName, 'free'>,
        identityKey: identity.key,
        returnUrl: successUrl,
        origin,
        customerEmail:
          typeof v.email === 'string' && v.email.includes('@')
            ? v.email.trim()
            : undefined,
        customerName:
          typeof v.name === 'string' ? v.name.trim().slice(0, 80) : undefined,
      });
      return json(
        {
          ok: true,
          provider: 'dodo',
          session_id: session.session_id,
          url: session.checkout_url,
          tier,
        },
        200,
        req
      );
    } catch (e: any) {
      return json(
        { error: 'dodo error: ' + String(e?.message ?? e).slice(0, 200) },
        502,
        req
      );
    }
  }

  const useStripe =
    requestedProvider === 'stripe' ||
    (requestedProvider !== 'waffo' &&
      (activePaymentProvider() === 'stripe' ||
        (stripeConfigured() && !waffoConfigured())));

  if (useStripe) {
    if (!stripeConfigured()) {
      return json(
        { error: 'stripe not configured (STRIPE_SECRET_KEY missing)' },
        501,
        req
      );
    }
    const existing = await qOne<{ stripe_customer_id: string }>(
      'SELECT stripe_customer_id FROM subscriptions WHERE device_hash = $1',
      [identity.key]
    );
    try {
      const session = await createStripeCheckoutSession({
        tier: tier as Exclude<TierName, 'free'>,
        identityKey: identity.key,
        successUrl,
        cancelUrl: v.cancel_url || '/tickets?sub=cancel',
        origin,
        customerId: existing?.stripe_customer_id || undefined,
      });
      return json(
        {
          ok: true,
          provider: 'stripe',
          session_id: session.id,
          url: session.url,
          tier,
        },
        200,
        req
      );
    } catch (e: any) {
      return json(
        { error: 'stripe error: ' + String(e?.message ?? e).slice(0, 200) },
        502,
        req
      );
    }
  }

  if (!waffoConfigured()) {
    return json(
      {
        error:
          'payment not configured (set STRIPE_SECRET_KEY or WAFFO_MERCHANT_ID / WAFFO_PRIVATE_KEY)',
      },
      501,
      req
    );
  }

  const pid = productId(tier);
  if (!pid)
    return json({ error: 'product not configured for tier ' + tier }, 501, req);

  try {
    const url = await createCheckoutSession(
      pid,
      { device_hash: identity.key, tier },
      successUrl
    );
    return json({ ok: true, provider: 'waffo', url, tier }, 200, req);
  } catch (e: any) {
    return json(
      { error: 'waffo error: ' + String(e?.message ?? e).slice(0, 200) },
      502,
      req
    );
  }
}
