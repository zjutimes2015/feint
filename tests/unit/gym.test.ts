import { describe, expect, it } from 'vitest';
import { guides, intervalAt, nextDrill } from '../../src/lib/gym';

describe('boxing gym', () => {
  it('keeps localized entry points unique', () => {
    expect(new Set(guides.map(([slug]) => slug)).size).toBe(guides.length);
    for (const item of guides) expect(item.every(Boolean)).toBe(true);
  });

  it('skips the last rest in the ten minute workout', () => {
    expect(intervalAt(120000, 120, 40, 4)?.resting).toBe(true);
    expect(intervalAt(160000, 120, 40, 4)?.round).toBe(2);
    expect(intervalAt(599999, 120, 40, 4)?.left).toBe(1);
    expect(intervalAt(600000, 120, 40, 4)).toBeNull();
    expect(intervalAt(180000, 180, 0, 2)?.round).toBe(2);
  });

  it('distinguishes weak guard, short rounds and voice-only practice', () => {
    const r = { id: 'test', at: 1, seconds: 210, day: 2, punches: 100, guard: 87 };
    expect(nextDrill([]).day).toBe(1);
    expect(nextDrill([r]).day).toBe(3);
    expect(nextDrill([{ ...r, guard: 45 }]).day).toBe(1);
    expect(nextDrill([{ ...r, seconds: 12 }]).day).toBe(2);
    expect(nextDrill([{ ...r, guard: null, punches: 0 }]).day).toBe(3);
  });
});
