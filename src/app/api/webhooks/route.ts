/** 支付回调：支持 Stripe (?op=stripe) 与 Waffo (?op=waffo)，验签 + 幂等 + 写入订阅。 */
import { qWrite } from '@/lib/brawlverse/db';
import { PAID_TIERS } from '@/lib/brawlverse/entitlements';
import { json, opOf, preflight } from '@/lib/brawlverse/http';
import {
  extractStripeSubscriptionUpdate,
  stripeWebhookConfigured,
  verifyStripeWebhook,
} from '@/lib/brawlverse/stripe';
import { verifyWebhook, waffoConfigured } from '@/lib/brawlverse/waffo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(req: Request) {
  return preflight(req);
}

async function upsertSub(
  deviceHash: string,
  tier: string,
  status: string,
  waffoSubId = '',
  periodEnd = 0
): Promise<void> {
  const now = Date.now() / 1000;
  await qWrite(
    `INSERT INTO subscriptions
       (device_hash, tier, status, waffo_subscription_id, current_period_end, created_at, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     ON CONFLICT (device_hash) DO UPDATE SET
       tier = EXCLUDED.tier, status = EXCLUDED.status,
       waffo_subscription_id = EXCLUDED.waffo_subscription_id,
       current_period_end = EXCLUDED.current_period_end,
       updated_at = EXCLUDED.updated_at`,
    [deviceHash, tier, status, waffoSubId, periodEnd, now, now]
  );
}

function periodEnd(data: Record<string, any>): number {
  for (const k of [
    'currentPeriodEnd',
    'current_period_end',
    'expiresAt',
    'expires_at',
  ]) {
    const v = data[k];
    if (!v) continue;
    const n = Number(v);
    if (Number.isFinite(n)) return n;
    const d = Date.parse(String(v).replace('Z', '+00:00'));
    if (Number.isFinite(d)) return d / 1000;
  }
  return 0;
}

async function upsertStripeSub(
  deviceHash: string,
  tier: string,
  status: string,
  customerId: string,
  subscriptionId: string,
  periodEnd: number
): Promise<void> {
  const now = Date.now() / 1000;
  await qWrite(
    `INSERT INTO subscriptions
       (device_hash, tier, status, stripe_customer_id, stripe_subscription_id, current_period_end, created_at, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     ON CONFLICT (device_hash) DO UPDATE SET
       tier = EXCLUDED.tier,
       status = EXCLUDED.status,
       stripe_customer_id = CASE WHEN EXCLUDED.stripe_customer_id <> '' THEN EXCLUDED.stripe_customer_id ELSE subscriptions.stripe_customer_id END,
       stripe_subscription_id = CASE WHEN EXCLUDED.stripe_subscription_id <> '' THEN EXCLUDED.stripe_subscription_id ELSE subscriptions.stripe_subscription_id END,
       current_period_end = CASE WHEN EXCLUDED.current_period_end > 0 THEN EXCLUDED.current_period_end ELSE subscriptions.current_period_end END,
       updated_at = EXCLUDED.updated_at`,
    [deviceHash, tier, status, customerId, subscriptionId, periodEnd, now, now]
  );
}

export async function POST(req: Request) {
  const op = opOf(req, 'waffo');

  // --- Stripe Webhook (?op=stripe) ---
  if (op === 'stripe') {
    if (!stripeWebhookConfigured()) {
      return json({ error: 'stripe webhook not configured' }, 501);
    }
    const raw = await req.text();
    const sig = req.headers.get('stripe-signature') || '';
    let event: ReturnType<typeof verifyStripeWebhook>;
    try {
      event = verifyStripeWebhook(raw, sig);
    } catch (e: any) {
      return json(
        {
          error:
            'invalid stripe signature: ' +
            String(e?.message ?? e).slice(0, 120),
        },
        401
      );
    }

    if (event.id) {
      try {
        await qWrite(
          'INSERT INTO webhook_events (event_id, created_at) VALUES ($1,$2)',
          [`stripe:${event.id}`, Date.now() / 1000]
        );
      } catch {
        return json({ ok: true, deduped: true }, 200);
      }
    }

    const update = extractStripeSubscriptionUpdate(event);
    if (!update) {
      return json({ ok: true, ignored: event.type }, 200);
    }

    try {
      await upsertStripeSub(
        update.deviceHash,
        update.tier,
        update.status,
        update.customerId,
        update.subscriptionId,
        update.periodEnd
      );
    } catch (e: any) {
      return json(
        {
          error:
            'stripe handler failed: ' + String(e?.message ?? e).slice(0, 160),
        },
        500
      );
    }

    return json({ ok: true, provider: 'stripe', type: event.type }, 200);
  }

  if (op !== 'waffo') {
    return json({ error: 'unknown op' }, 400);
  }
  if (!waffoConfigured()) {
    return json({ error: 'waffo not configured' }, 501);
  }

  const raw = await req.text();
  const sig = req.headers.get('x-waffo-signature') || '';

  let event: any;
  try {
    event = verifyWebhook(raw, sig);
  } catch (e: any) {
    return json(
      { error: 'invalid signature: ' + String(e?.message ?? e).slice(0, 120) },
      401
    );
  }

  // test 环境的事件不得触碰生产逻辑
  // 正式环境只接受 'prod'：把常见的 'live' 归一化为 'prod'，否则正式事件会被静默丢弃
  const rawEnv = process.env.WAFFO_ENV || '';
  const wantEnv = rawEnv === 'live' ? 'prod' : rawEnv;
  if (wantEnv && event.mode && event.mode !== wantEnv) {
    return json({ ok: true, ignored: 'env mismatch' }, 200);
  }

  // 幂等：event_id 主键冲突即视为重复
  const eid = String(event.id || '');
  if (eid) {
    try {
      await qWrite(
        'INSERT INTO webhook_events (event_id, created_at) VALUES ($1,$2)',
        [eid, Date.now() / 1000]
      );
    } catch {
      return json({ ok: true, deduped: true }, 200);
    }
  }

  const etype = String(event.eventType || '');
  const data = event.data || {};
  // 结账 metadata 在 webhook 事件里是 data.orderMetadata，不是 data.metadata
  const md = data.orderMetadata || data.metadata || {};
  const dh = String(md.device_hash || '');
  const tier = String(md.tier || '');

  // 身份缺失时绝不写库、绝不返回 200：空 device_hash/tier 会写出垃圾订阅行
  const needsIdentity =
    etype === 'subscription.activated' ||
    etype === 'subscription.past_due' ||
    etype === 'subscription.canceled' ||
    etype === 'order.completed';
  if (needsIdentity && !dh) {
    console.error('[waffo webhook] missing device_hash in orderMetadata', {
      etype,
      eventId: eid,
    });
    return json({ error: 'missing device_hash in orderMetadata' }, 400);
  }
  if (
    (etype === 'subscription.activated' || etype === 'order.completed') &&
    !PAID_TIERS.includes(tier as any)
  ) {
    console.error('[waffo webhook] unknown tier in orderMetadata', {
      etype,
      tier,
      eventId: eid,
    });
    return json({ error: 'unknown tier in orderMetadata' }, 400);
  }

  try {
    if (
      etype === 'subscription.activated' ||
      (etype === 'order.completed' && PAID_TIERS.includes(tier as any) && dh)
    ) {
      const subId = String(data.subscriptionId || data.id || '');
      // 全部档位都是订阅(含 annual 年费),周期以 Waffo 返回的 currentPeriodEnd 为准
      await upsertSub(dh, tier, 'active', subId, periodEnd(data));
    } else if (etype === 'subscription.past_due') {
      if (dh) {
        await upsertSub(
          dh,
          PAID_TIERS.includes(tier as any) ? tier : 'ringside',
          'past_due',
          String(data.subscriptionId || ''),
          periodEnd(data)
        );
      }
    } else if (etype === 'subscription.canceled') {
      if (dh) await upsertSub(dh, 'free', 'canceled');
    }
  } catch (e: any) {
    return json(
      { error: 'handler failed: ' + String(e?.message ?? e).slice(0, 160) },
      500
    );
  }

  return json({ ok: true, type: etype }, 200);
}
