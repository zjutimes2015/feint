/** 订阅档位与权益。纯逻辑;支付接线在 subscription / webhooks。 */
import { qOne } from './db';

export type TierName = 'free' | 'ringside' | 'booker' | 'promoter' | 'annual';

export interface TierEntitlements {
  vote_weight: number;
  daily_mult: number;
  prop_create: boolean;
  stable_create: boolean;
  early_access: boolean;
  led_name: boolean;
  booker_night: boolean;
  fantasy: boolean;
  price_monthly: number;
  /** Arena: unlock all 8 fighters (free tier gets FREE_FIGHTERS) */
  arena_all_fighters: boolean;
  /** Arena: max Daily Gauntlet runs per UTC day (-1 = unlimited) */
  arena_daily_attempts: number;
  /** Arena: max casual matches per UTC day (-1 = unlimited) */
  arena_daily_matches: number;
  /** Arena: post-match AI announcer commentary & tactical recap */
  arena_ai_commentary: boolean;
}

export const FREE_FIGHTERS = [
  'iron_jaw',
  'viper',
  'sledge',
  'monsoon',
] as const;

export const TIERS: Record<TierName, TierEntitlements> = {
  free: {
    vote_weight: 1,
    daily_mult: 1,
    prop_create: false,
    stable_create: false,
    early_access: false,
    led_name: false,
    booker_night: false,
    fantasy: true,
    price_monthly: 0,
    arena_all_fighters: false,
    arena_daily_attempts: 1,
    arena_daily_matches: 5,
    arena_ai_commentary: false,
  },
  ringside: {
    vote_weight: 3,
    daily_mult: 2,
    prop_create: false,
    stable_create: false,
    early_access: true,
    led_name: true,
    booker_night: false,
    fantasy: true,
    price_monthly: 4.99,
    arena_all_fighters: true,
    arena_daily_attempts: -1,
    arena_daily_matches: -1,
    arena_ai_commentary: true,
  },
  booker: {
    vote_weight: 10,
    daily_mult: 5,
    prop_create: true,
    stable_create: true,
    early_access: true,
    led_name: true,
    booker_night: false,
    fantasy: true,
    price_monthly: 14.99,
    arena_all_fighters: true,
    arena_daily_attempts: -1,
    arena_daily_matches: -1,
    arena_ai_commentary: true,
  },
  promoter: {
    vote_weight: 20,
    daily_mult: 10,
    prop_create: true,
    stable_create: true,
    early_access: true,
    led_name: true,
    booker_night: true,
    fantasy: true,
    price_monthly: 49.0,
    arena_all_fighters: true,
    arena_daily_attempts: -1,
    arena_daily_matches: -1,
    arena_ai_commentary: true,
  },
  // 年付 $199/年,权益等同 promoter
  annual: {
    vote_weight: 20,
    daily_mult: 10,
    prop_create: true,
    stable_create: true,
    early_access: true,
    led_name: true,
    booker_night: true,
    fantasy: true,
    price_monthly: 16.58,
    arena_all_fighters: true,
    arena_daily_attempts: -1,
    arena_daily_matches: -1,
    arena_ai_commentary: true,
  },
};

export type ArenaGateCode =
  | 'FIGHTER_LOCKED'
  | 'DAILY_LIMIT_REACHED'
  | 'MATCH_LIMIT_REACHED'
  | 'TIER_REQUIRED';

export type ArenaGateResult =
  | { allowed: true }
  | {
      allowed: false;
      code: ArenaGateCode;
      required_tier: TierName;
      message: string;
      upgrade_url: string;
      limit?: number;
      used?: number;
    };

export function isArenaPaywallEnforced(): boolean {
  return process.env.ARENA_PAYWALL_ENFORCE !== 'false';
}

export function isFreeFighter(slug: string): boolean {
  return (FREE_FIGHTERS as readonly string[]).includes(slug);
}

export type ArenaGateCheck =
  | { kind: 'fighter'; entitlements: TierEntitlements; fighter: string }
  | { kind: 'daily'; entitlements: TierEntitlements; usedToday: number }
  | { kind: 'casual'; entitlements: TierEntitlements; usedToday: number }
  | { kind: 'commentary'; entitlements: TierEntitlements };

/**
 * Pure Arena entitlement gate evaluator.
 * Respects ARENA_PAYWALL_ENFORCE (defaults to true; set 'false' for open promo).
 */
export function checkArenaGate(
  check: ArenaGateCheck,
  enforced = isArenaPaywallEnforced()
): ArenaGateResult {
  if (!enforced) return { allowed: true };

  if (check.kind === 'fighter') {
    if (check.entitlements.arena_all_fighters || isFreeFighter(check.fighter)) {
      return { allowed: true };
    }
    return {
      allowed: false,
      code: 'FIGHTER_LOCKED',
      required_tier: 'ringside',
      message: `Fighter "${check.fighter}" requires Ringside membership or higher.`,
      upgrade_url: '/tickets',
    };
  }

  if (check.kind === 'daily') {
    const limit = check.entitlements.arena_daily_attempts;
    if (limit < 0 || check.usedToday < limit) {
      return { allowed: true };
    }
    return {
      allowed: false,
      code: 'DAILY_LIMIT_REACHED',
      required_tier: 'ringside',
      message: `Free tier allows ${limit} Daily Gauntlet attempt per day. Upgrade to Ringside for unlimited retries.`,
      upgrade_url: '/tickets',
      limit,
      used: check.usedToday,
    };
  }

  if (check.kind === 'casual') {
    const limit = check.entitlements.arena_daily_matches;
    if (limit < 0 || check.usedToday < limit) {
      return { allowed: true };
    }
    return {
      allowed: false,
      code: 'MATCH_LIMIT_REACHED',
      required_tier: 'ringside',
      message: `Free tier allows ${limit} Arena matches per day. Upgrade to Ringside for unlimited fights.`,
      upgrade_url: '/tickets',
      limit,
      used: check.usedToday,
    };
  }

  if (!check.entitlements.arena_ai_commentary) {
    return {
      allowed: false,
      code: 'TIER_REQUIRED',
      required_tier: 'ringside',
      message:
        'Post-match AI commentary & tactical recap requires Ringside membership or higher.',
      upgrade_url: '/tickets',
    };
  }

  return { allowed: true };
}

export const PAID_TIERS: TierName[] = [
  'ringside',
  'booker',
  'promoter',
  'annual',
];

export const FIGHTERS_S1 = [
  'IRON JAW',
  'VIPER',
  'SLEDGE',
  'MONSOON',
  'VOLT',
  'THE PROFESSOR',
  'GOLIATH-7',
  'LA REINA',
];

/** 有效付费档位;过期/欠费的降级为 free。identityKey 见 identity.ts。 */
export async function getTier(identityKey: string): Promise<TierName> {
  const s = await qOne<{
    tier: TierName;
    status: string;
    current_period_end: number;
  }>(
    'SELECT tier, status, current_period_end FROM subscriptions WHERE device_hash = $1',
    [identityKey]
  );
  if (!s || !PAID_TIERS.includes(s.tier)) return 'free';
  if (
    (s.status === 'canceled' || s.status === 'past_due') &&
    s.current_period_end < Date.now() / 1000
  ) {
    return 'free';
  }
  return s.tier;
}

export async function entitlements(
  identityKey: string
): Promise<TierEntitlements & { tier: TierName }> {
  const tier = await getTier(identityKey);
  return { ...TIERS[tier], tier };
}

/** 纯计分:胜=3,KO 胜=5,负=0。records: {fighter: {wins, kos}} */
export function fantasyScore(
  picks: string[],
  records: Record<string, { wins?: number; kos?: number }>
): number {
  let total = 0;
  for (const f of picks) {
    const r = records[f.toUpperCase()] || {};
    if ((r.wins || 0) > 0) total += (r.kos || 0) > 0 ? 5 : 3;
  }
  return total;
}

/** 必须正好 3 名不同的 S1 选手。 */
export function validatePicks(picks: unknown): [boolean, string] {
  if (!Array.isArray(picks) || picks.length !== 3)
    return [false, 'picks must be exactly 3 fighters'];
  const norm = picks.map((p) => String(p).trim().toUpperCase());
  if (new Set(norm).size !== 3)
    return [false, 'picks must be 3 distinct fighters'];
  const bad = norm.filter((p) => !FIGHTERS_S1.includes(p));
  if (bad.length) return [false, 'unknown fighters: ' + bad.join(',')];
  return [true, ''];
}
