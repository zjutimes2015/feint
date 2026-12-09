/**
 * Shared types, sanitization, and sorting helpers for the
 * FEINT Cloud Fight Record & Global Top 50 Belt Leaderboard.
 */
import { BOXING_LEGENDS } from '@/lib/coach/legends';
import { getBeltForElo } from '@/lib/coach/progression';

export interface LeaderboardEntry {
  rank: number;
  identityKey: string;
  displayName: string;
  elo: number;
  beltBadge: string;
  beltEn: string;
  beltZh: string;
  beltColor: string;
  wins: number;
  losses: number;
  draws: number;
  kos: number;
  streak: number;
  medalsCount: number;
  isAi: boolean;
  isMe?: boolean;
}

export interface RawProfileRow {
  identity_key: string;
  display_name: string;
  elo: number;
  wins: number;
  losses: number;
  draws: number;
  kos: number;
  streak: number;
  best_streak: number;
  medals_json: string;
}

export function sanitizeProfilePayload(input: {
  displayName?: unknown;
  elo?: unknown;
  wins?: unknown;
  losses?: unknown;
  draws?: unknown;
  kos?: unknown;
  streak?: unknown;
  bestStreak?: unknown;
  medals?: unknown;
}) {
  const clampInt = (v: unknown, min: number, max: number, fallback: number) => {
    const n = Math.floor(Number(v));
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  };

  const displayName =
    String(input.displayName ?? '')
      .replace(/[\r\n\t<>]+/g, ' ')
      .trim()
      .slice(0, 24) || 'FEINT Boxer';

  const medals = Array.isArray(input.medals)
    ? Array.from(
        new Set(
          input.medals.map((m) => String(m).trim().slice(0, 32)).filter(Boolean)
        )
      ).slice(0, 12)
    : [];

  return {
    displayName,
    elo: clampInt(input.elo, 600, 3000, 1000),
    wins: clampInt(input.wins, 0, 10000, 0),
    losses: clampInt(input.losses, 0, 10000, 0),
    draws: clampInt(input.draws, 0, 10000, 0),
    kos: clampInt(input.kos, 0, 10000, 0),
    streak: clampInt(input.streak, 0, 500, 0),
    bestStreak: clampInt(input.bestStreak, 0, 500, 0),
    medals,
  };
}

/**
 * Merges real human player rows with the 8 Championship AI Benchmark Archetypes
 * and ranks the Top 50 by Elo DESC, Wins DESC, KOs DESC.
 */
export function buildRankedLeaderboard(
  humanRows: RawProfileRow[],
  myIdentityKey?: string,
  limit = 50
): { entries: LeaderboardEntry[]; myRank: number | null } {
  const combined: Omit<LeaderboardEntry, 'rank'>[] = [];

  for (const row of humanRows) {
    const belt = getBeltForElo(row.elo);
    let medalsCount = 0;
    try {
      const arr = JSON.parse(row.medals_json);
      if (Array.isArray(arr)) medalsCount = arr.length;
    } catch {
      medalsCount = 0;
    }
    combined.push({
      identityKey: row.identity_key,
      displayName: row.display_name,
      elo: row.elo,
      beltBadge: belt.badge,
      beltEn: belt.en,
      beltZh: belt.zh,
      beltColor: belt.color,
      wins: row.wins,
      losses: row.losses,
      draws: row.draws,
      kos: row.kos,
      streak: row.streak,
      medalsCount,
      isAi: false,
      isMe: Boolean(myIdentityKey && row.identity_key === myIdentityKey),
    });
  }

  // Add the 8 Championship AI Legends as benchmark targets on the ladder
  for (const leg of BOXING_LEGENDS) {
    const belt = getBeltForElo(leg.eloRating);
    combined.push({
      identityKey: `ai:${leg.id}`,
      displayName: `${leg.zhName} / ${leg.name.split('·')[0].trim()}`,
      elo: leg.eloRating,
      beltBadge: belt.badge,
      beltEn: belt.en,
      beltZh: belt.zh,
      beltColor: belt.color,
      wins: Math.round((leg.eloRating - 1200) / 18),
      losses: 2,
      draws: 0,
      kos: Math.round((leg.eloRating - 1350) / 22),
      streak: 3,
      medalsCount: 5,
      isAi: true,
      isMe: false,
    });
  }

  combined.sort((a, b) => {
    if (b.elo !== a.elo) return b.elo - a.elo;
    if (b.wins !== a.wins) return b.wins - a.wins;
    return b.kos - a.kos;
  });

  let myRank: number | null = null;
  const ranked: LeaderboardEntry[] = combined.map((item, idx) => {
    const rank = idx + 1;
    if (item.isMe) myRank = rank;
    return { ...item, rank };
  });

  return { entries: ranked.slice(0, limit), myRank };
}
