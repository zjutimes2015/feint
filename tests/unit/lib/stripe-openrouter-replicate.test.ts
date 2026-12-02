import {
  DEFAULT_OPENROUTER_MODEL,
  resolveOpenRouterModelId,
} from '@/lib/brawlverse/openrouter';
import {
  buildFighterPortraitPrompt,
  buildKoPosterPrompt,
  extractReplicateImageUrl,
} from '@/lib/brawlverse/replicate';
import {
  buildStripeLineItem,
  extractStripeSubscriptionUpdate,
} from '@/lib/brawlverse/stripe';
import { describe, expect, it } from 'vitest';

describe('brawlverse stripe integration', () => {
  it('builds inline price_data when Stripe Price ID is not preconfigured', () => {
    const prev = process.env.STRIPE_PRICE_RINGSIDE;
    const prevPub = process.env.NEXT_PUBLIC_STRIPE_PRICE_RINGSIDE;
    delete process.env.STRIPE_PRICE_RINGSIDE;
    delete process.env.NEXT_PUBLIC_STRIPE_PRICE_RINGSIDE;
    try {
      const item = buildStripeLineItem('ringside');
      expect(item.quantity).toBe(1);
      expect(item.price_data?.unit_amount).toBe(499);
      expect(item.price_data?.recurring?.interval).toBe('month');
    } finally {
      if (prev !== undefined) process.env.STRIPE_PRICE_RINGSIDE = prev;
      if (prevPub !== undefined)
        process.env.NEXT_PUBLIC_STRIPE_PRICE_RINGSIDE = prevPub;
    }
  });

  it('maps checkout.session.completed, subscription updates, and cancellations cleanly', () => {
    const completed = extractStripeSubscriptionUpdate({
      type: 'checkout.session.completed',
      data: {
        object: {
          customer: 'cus_123',
          subscription: 'sub_456',
          metadata: { device_hash: 'u:user-1', tier: 'booker' },
        },
      } as any,
    });
    expect(completed).toEqual({
      deviceHash: 'u:user-1',
      tier: 'booker',
      status: 'active',
      customerId: 'cus_123',
      subscriptionId: 'sub_456',
      periodEnd: 0,
    });

    const deleted = extractStripeSubscriptionUpdate({
      type: 'customer.subscription.deleted',
      data: {
        object: {
          id: 'sub_456',
          customer: 'cus_123',
          status: 'canceled',
          current_period_end: 1800000000,
          metadata: { device_hash: 'u:user-1', tier: 'booker' },
        },
      } as any,
    });
    expect(deleted).toMatchObject({
      deviceHash: 'u:user-1',
      tier: 'free',
      status: 'canceled',
      subscriptionId: 'sub_456',
    });
  });
});

describe('openrouter & replicate helpers', () => {
  it('resolves OpenRouter model id with override and safe default', () => {
    expect(resolveOpenRouterModelId('anthropic/claude-3.5-haiku')).toBe(
      'anthropic/claude-3.5-haiku'
    );
    const prev = process.env.OPENROUTER_MODEL;
    delete process.env.OPENROUTER_MODEL;
    try {
      expect(resolveOpenRouterModelId()).toBe(DEFAULT_OPENROUTER_MODEL);
    } finally {
      if (prev !== undefined) process.env.OPENROUTER_MODEL = prev;
    }
  });

  it('builds comic prompts and extracts Replicate image URLs across SDK output shapes', () => {
    const portrait = buildFighterPortraitPrompt({
      name: 'CYBER KNUCKLE',
      style: 'counter puncher',
      traits: 'glowing visor',
    });
    expect(portrait).toContain('CYBER KNUCKLE');
    expect(portrait).toContain('American comic');

    const poster = buildKoPosterPrompt({
      winnerName: 'IRON JAW',
      loserName: 'VIPER',
      winningMove: 'uppercut',
      roundNo: 4,
    });
    expect(poster).toContain('IRON JAW');
    expect(poster).toContain('uppercut');
    expect(poster).toContain('round 4');

    expect(
      extractReplicateImageUrl(['https://replicate.delivery/a.webp'])
    ).toBe('https://replicate.delivery/a.webp');
    expect(
      extractReplicateImageUrl([
        { url: () => new URL('https://replicate.delivery/b.webp') },
      ])
    ).toBe('https://replicate.delivery/b.webp');
    expect(extractReplicateImageUrl([])).toBeNull();
  });
});
