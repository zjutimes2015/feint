import {
  dodoConfigured,
  dodoEnvironment,
  dodoProductId,
  mapDodoEventToSubscription,
  verifyDodoWebhook,
} from '@/lib/brawlverse/dodo';
import { Webhook } from 'standardwebhooks';
import { afterEach, describe, expect, it } from 'vitest';

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

describe('Dodo Payments integration', () => {
  it('detects configuration and environment mode cleanly', () => {
    delete process.env.DODO_PAYMENTS_API_KEY;
    expect(dodoConfigured()).toBe(false);

    process.env.DODO_PAYMENTS_API_KEY = 'dodo_test_123';
    expect(dodoConfigured()).toBe(true);

    process.env.DODO_PAYMENTS_ENVIRONMENT = 'test_mode';
    expect(dodoEnvironment()).toBe('test_mode');

    process.env.DODO_PAYMENTS_ENVIRONMENT = 'live_mode';
    expect(dodoEnvironment()).toBe('live_mode');
  });

  it('resolves product IDs per tier', () => {
    process.env.DODO_PRODUCT_ID_RINGSIDE = 'pdt_ringside_001';
    process.env.NEXT_PUBLIC_DODO_PRODUCT_BOOKER = 'pdt_booker_002';
    expect(dodoProductId('ringside')).toBe('pdt_ringside_001');
    expect(dodoProductId('booker')).toBe('pdt_booker_002');
    expect(dodoProductId('unknown')).toBe('');
  });

  it('verifies Standard Webhooks signatures accurately', () => {
    const secret = 'whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw';
    const wh = new Webhook(secret);
    const msgId = 'msg_test_001';
    const ts = new Date();
    const payload = JSON.stringify({
      type: 'subscription.active',
      data: {
        subscription_id: 'sub_dodo_123',
        customer: { customer_id: 'cus_dodo_456' },
        metadata: { device_hash: 'u:user_1', tier: 'ringside' },
      },
    });
    const sig = wh.sign(msgId, ts, payload);

    const verified = verifyDodoWebhook(
      payload,
      {
        'webhook-id': msgId,
        'webhook-timestamp': String(Math.floor(ts.getTime() / 1000)),
        'webhook-signature': sig,
      },
      secret
    );
    expect(verified.type).toBe('subscription.active');
    expect(verified.data?.subscription_id).toBe('sub_dodo_123');
  });

  it('maps subscription.active and subscription.cancelled events to entitlements', () => {
    const active = mapDodoEventToSubscription({
      type: 'subscription.active',
      data: {
        subscription_id: 'sub_1',
        customer: { customer_id: 'cus_1' },
        metadata: { device_hash: 'u:alice', tier: 'booker' },
        next_billing_date: '2027-01-01T00:00:00Z',
      },
    });
    expect(active).not.toBeNull();
    expect(active?.tier).toBe('booker');
    expect(active?.status).toBe('active');
    expect(active?.customerId).toBe('cus_1');

    const cancelled = mapDodoEventToSubscription({
      type: 'subscription.cancelled',
      data: {
        subscription_id: 'sub_1',
        customer: { customer_id: 'cus_1' },
        metadata: { device_hash: 'u:alice', tier: 'booker' },
      },
    });
    expect(cancelled).not.toBeNull();
    expect(cancelled?.tier).toBe('free');
    expect(cancelled?.status).toBe('canceled');
  });
});
