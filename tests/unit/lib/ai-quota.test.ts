import {
  getMonthKey,
  getReplicateTierLimit,
  REPLICATE_MONTHLY_LIMITS,
  REPLICATE_UNIT_COST_USD,
} from '@/lib/brawlverse/ai-quota';
import { describe, expect, it } from 'vitest';

describe('Replicate Monthly Quota & Margin Guardrails', () => {
  it('enforces tier-based caps that keep unit image COGS well below 10% of tier price', () => {
    expect(getReplicateTierLimit('free')).toBe(0);
    expect(getReplicateTierLimit('ringside')).toBe(30);
    expect(getReplicateTierLimit('booker')).toBe(100);
    expect(getReplicateTierLimit('promoter')).toBe(300);
    expect(getReplicateTierLimit('annual')).toBe(300);

    // Ringside ($4.99): 30 * $0.003 = $0.09 (<2% of revenue!)
    expect(
      REPLICATE_MONTHLY_LIMITS.ringside * REPLICATE_UNIT_COST_USD
    ).toBeLessThan(0.1);
    // Booker ($14.99): 100 * $0.003 = $0.30 (~2% of revenue!)
    expect(
      REPLICATE_MONTHLY_LIMITS.booker * REPLICATE_UNIT_COST_USD
    ).toBeLessThan(0.35);
  });

  it('formats UTC month keys consistently', () => {
    expect(getMonthKey(new Date('2026-12-06T08:00:00Z'))).toBe('2026-12');
    expect(getMonthKey(new Date('2026-01-01T00:00:00Z'))).toBe('2026-01');
  });
});
