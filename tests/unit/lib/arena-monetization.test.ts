import { buildTacticalCommentary } from '@/lib/arena/commentary';
import {
  FREE_FIGHTERS,
  TIERS,
  checkArenaGate,
} from '@/lib/brawlverse/entitlements';
import { describe, expect, it } from 'vitest';

describe('arena paywall entitlement gates', () => {
  it('allows free fighters and locks premium fighters on free tier', () => {
    for (const f of FREE_FIGHTERS) {
      expect(
        checkArenaGate(
          { kind: 'fighter', entitlements: TIERS.free, fighter: f },
          true
        )
      ).toEqual({ allowed: true });
    }

    const locked = checkArenaGate(
      { kind: 'fighter', entitlements: TIERS.free, fighter: 'la_reina' },
      true
    );
    expect(locked.allowed).toBe(false);
    if (!locked.allowed) {
      expect(locked.code).toBe('FIGHTER_LOCKED');
      expect(locked.required_tier).toBe('ringside');
    }
  });

  it('enforces daily gauntlet and casual match limits on free tier', () => {
    expect(
      checkArenaGate(
        { kind: 'daily', entitlements: TIERS.free, usedToday: 0 },
        true
      )
    ).toEqual({ allowed: true });

    const dailyBlocked = checkArenaGate(
      { kind: 'daily', entitlements: TIERS.free, usedToday: 1 },
      true
    );
    expect(dailyBlocked.allowed).toBe(false);
    if (!dailyBlocked.allowed) {
      expect(dailyBlocked.code).toBe('DAILY_LIMIT_REACHED');
      expect(dailyBlocked.limit).toBe(1);
      expect(dailyBlocked.used).toBe(1);
    }

    expect(
      checkArenaGate(
        { kind: 'casual', entitlements: TIERS.free, usedToday: 4 },
        true
      )
    ).toEqual({ allowed: true });

    const casualBlocked = checkArenaGate(
      { kind: 'casual', entitlements: TIERS.free, usedToday: 5 },
      true
    );
    expect(casualBlocked.allowed).toBe(false);
    if (!casualBlocked.allowed) {
      expect(casualBlocked.code).toBe('MATCH_LIMIT_REACHED');
      expect(casualBlocked.limit).toBe(5);
    }
  });

  it('gates post-match commentary to ringside+ and unlocks everything for paid tiers', () => {
    const blocked = checkArenaGate(
      { kind: 'commentary', entitlements: TIERS.free },
      true
    );
    expect(blocked.allowed).toBe(false);
    if (!blocked.allowed) expect(blocked.code).toBe('TIER_REQUIRED');

    expect(
      checkArenaGate(
        { kind: 'fighter', entitlements: TIERS.ringside, fighter: 'goliath-7' },
        true
      )
    ).toEqual({ allowed: true });
    expect(
      checkArenaGate(
        { kind: 'daily', entitlements: TIERS.ringside, usedToday: 99 },
        true
      )
    ).toEqual({ allowed: true });
    expect(
      checkArenaGate(
        { kind: 'casual', entitlements: TIERS.ringside, usedToday: 99 },
        true
      )
    ).toEqual({ allowed: true });
    expect(
      checkArenaGate({ kind: 'commentary', entitlements: TIERS.ringside }, true)
    ).toEqual({ allowed: true });
  });

  it('bypasses all gates when ARENA_PAYWALL_ENFORCE is disabled', () => {
    expect(
      checkArenaGate(
        { kind: 'fighter', entitlements: TIERS.free, fighter: 'volt' },
        false
      )
    ).toEqual({ allowed: true });
    expect(
      checkArenaGate({ kind: 'commentary', entitlements: TIERS.free }, false)
    ).toEqual({ allowed: true });
  });
});

describe('tactical commentary engine', () => {
  it('extracts KO headline, turning point, feints, and stamina warnings deterministically', () => {
    const recap = buildTacticalCommentary(
      {
        id: 'match-1',
        fighter_a: 'viper',
        fighter_b: 'iron_jaw',
        winner: 'A',
        round_no: 3,
        hp_a: 72,
        hp_b: 0,
        mode: 'daily',
      },
      [
        {
          round_no: 1,
          move_a: 'feint',
          move_b: 'block',
          log_json: JSON.stringify(['🎭 VIPER 佯攻得手！IRON JAW 被彻底读穿']),
          hp_a: 100,
          hp_b: 100,
          hype_a: 6,
          hype_b: 0,
        },
        {
          round_no: 2,
          move_a: 'uppercut',
          move_b: 'taunt',
          log_json: JSON.stringify(['💥 IRON JAW 嘲讽中被上勾拳命中']),
          hp_a: 100,
          hp_b: 34,
          hype_a: 16,
          hype_b: 30,
        },
        {
          round_no: 3,
          move_a: 'hook',
          move_b: 'cross',
          log_json: JSON.stringify(['💥 KO！VIPER 终结了IRON JAW！']),
          hp_a: 72,
          hp_b: 0,
          hype_a: 22,
          hype_b: 34,
        },
      ]
    );

    expect(recap.headline).toContain('VIPER');
    expect(recap.headline).toContain('ROUND 3');
    expect(recap.turning_point?.round).toBe(2);
    expect(recap.stats.feints_landed).toBe(1);
    expect(recap.stats.biggest_hit).toBe(66);
    expect(recap.announcer_lines).toHaveLength(3);
    expect(recap.tactical_tip.length).toBeGreaterThan(10);
  });
});
