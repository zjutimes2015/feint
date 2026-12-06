/**
 * Dodo Payments Webhook endpoint (`POST /api/webhooks/dodo`).
 * Verifies Standard Webhooks signatures, deduplicates via `webhook_events`,
 * and syncs active/canceled memberships into `subscriptions`.
 */
import { qOne, qWrite } from '@/lib/brawlverse/db';
import {
  type DodoWebhookEvent,
  mapDodoEventToSubscription,
  verifyDodoWebhook,
} from '@/lib/brawlverse/dodo';
import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const webhookId = req.headers.get('webhook-id') || '';
  const webhookTimestamp = req.headers.get('webhook-timestamp') || '';
  const webhookSignature = req.headers.get('webhook-signature') || '';

  if (!webhookId || !webhookTimestamp || !webhookSignature) {
    return NextResponse.json(
      { error: 'missing standardwebhooks headers' },
      { status: 400 }
    );
  }

  let rawBody: string;
  try {
    rawBody = await req.text();
  } catch {
    return NextResponse.json({ error: 'unable to read body' }, { status: 400 });
  }

  let event: DodoWebhookEvent;
  try {
    event = verifyDodoWebhook(rawBody, {
      'webhook-id': webhookId,
      'webhook-timestamp': webhookTimestamp,
      'webhook-signature': webhookSignature,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `invalid signature: ${err.message}`
            : 'invalid signature',
      },
      { status: 401 }
    );
  }

  // Idempotent deduplication by webhook-id
  const eventKey = `dodo:${webhookId}`;
  const seen = await qOne<{ event_id: string }>(
    'SELECT event_id FROM webhook_events WHERE event_id = $1',
    [eventKey]
  );
  if (seen) {
    return NextResponse.json({ received: true, duplicate: true });
  }

  const now = Date.now() / 1000;
  await qWrite(
    'INSERT INTO webhook_events (event_id, created_at) VALUES ($1, $2) ON CONFLICT (event_id) DO NOTHING',
    [eventKey, now]
  );

  const mapped = mapDodoEventToSubscription(event);
  if (mapped) {
    await qWrite(
      `INSERT INTO subscriptions
         (device_hash, tier, status, dodo_customer_id, dodo_subscription_id, current_period_end, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (device_hash) DO UPDATE SET
         tier = EXCLUDED.tier,
         status = EXCLUDED.status,
         dodo_customer_id = CASE WHEN EXCLUDED.dodo_customer_id <> '' THEN EXCLUDED.dodo_customer_id ELSE subscriptions.dodo_customer_id END,
         dodo_subscription_id = CASE WHEN EXCLUDED.dodo_subscription_id <> '' THEN EXCLUDED.dodo_subscription_id ELSE subscriptions.dodo_subscription_id END,
         current_period_end = EXCLUDED.current_period_end,
         updated_at = EXCLUDED.updated_at`,
      [
        mapped.deviceHash,
        mapped.tier,
        mapped.status,
        mapped.customerId,
        mapped.subscriptionId,
        mapped.periodEnd,
        now,
        now,
      ]
    );
  }

  return NextResponse.json({
    received: true,
    type: event.type,
    applied: Boolean(mapped),
  });
}
