/**
 * Official Boxing Promotion Ladder (Elo + Belt Tiers), Permanent Medals,
 * and Local Fight Record Book.
 */

export interface BeltRank {
  id: string;
  minElo: number;
  en: string;
  zh: string;
  badge: string;
  color: string;
}

export const BELT_RANKS: BeltRank[] = [
  {
    id: 'novice',
    minElo: 0,
    en: 'Amateur Novice',
    zh: '业余新秀',
    badge: '🥊',
    color: '#94a3b8',
  },
  {
    id: 'club',
    minElo: 1000,
    en: 'Club Fighter',
    zh: '拳馆主力',
    badge: '🥉',
    color: '#cd7f32',
  },
  {
    id: 'regional',
    minElo: 1200,
    en: 'Regional Contender',
    zh: '地区挑战者',
    badge: '🥈',
    color: '#cbd5e1',
  },
  {
    id: 'national',
    minElo: 1400,
    en: 'National Champion',
    zh: '全国冠军',
    badge: '🥇',
    color: '#f59e0b',
  },
  {
    id: 'continental',
    minElo: 1600,
    en: 'Continental Belt',
    zh: '洲际金腰带',
    badge: '🏅',
    color: '#10b981',
  },
  {
    id: 'challenger',
    minElo: 1800,
    en: 'World Title Challenger',
    zh: '世界头衔挑战者',
    badge: '💎',
    color: '#38bdf8',
  },
  {
    id: 'undisputed',
    minElo: 2000,
    en: 'Undisputed Champion',
    zh: '无争议世界拳王',
    badge: '👑',
    color: '#eab308',
  },
];

export interface HonorMedal {
  id: string;
  icon: string;
  enTitle: string;
  zhTitle: string;
  enDesc: string;
  zhDesc: string;
}

export const HONOR_MEDALS: HonorMedal[] = [
  {
    id: 'first_bell',
    icon: '🔔',
    enTitle: 'First Bell',
    zhTitle: '初登拳台',
    enDesc: 'Completed your first official Mode A Ring bout.',
    zhDesc: '完成首场模式 A 实时反应拳台正式比赛。',
  },
  {
    id: 'ko_artist',
    icon: '💥',
    enTitle: 'KO Artist',
    zhTitle: 'KO 终结者',
    enDesc: 'Won a Mode A Ring bout by Knockout or TKO.',
    zhDesc: '在实时拳台中以 KO 或 TKO 终结对手获胜。',
  },
  {
    id: 'untouchable',
    icon: '💨',
    enTitle: 'Untouchable',
    zhTitle: '幽灵闪避',
    enDesc: 'Landed 5+ Perfect Dodges in a single bout.',
    zhDesc: '单场比赛完成 5 次以上完美闪避/下潜。',
  },
  {
    id: 'iron_guard',
    icon: '🛡️',
    enTitle: 'Iron Chin',
    zhTitle: '钢铁下巴',
    enDesc: 'Won a bout while finishing with >= 75 HP.',
    zhDesc: '单场获胜且赛后剩余血量 ≥ 75。',
  },
  {
    id: 'contender_belt',
    icon: '🏆',
    enTitle: 'Title Contender',
    zhTitle: '金腰带晋升',
    enDesc: 'Reached 1200+ Elo (Regional Contender belt).',
    zhDesc: 'Elo 段位分突破 1200 分，晋升地区挑战者。',
  },
  {
    id: 'streak_3',
    icon: '🔥',
    enTitle: 'On Fire',
    zhTitle: '三连胜勋章',
    enDesc: 'Achieved a 3-bout winning streak on record.',
    zhDesc: '达成官方记录 3 连胜。',
  },
];

export interface FighterRecordBook {
  elo: number;
  wins: number;
  losses: number;
  draws: number;
  kos: number;
  streak: number;
  bestStreak: number;
  medals: string[];
  recentBouts: {
    ts: number;
    opponent: string;
    result: 'W' | 'L' | 'D';
    verdict: string;
    eloDelta: number;
  }[];
}

export const RECORD_STORAGE_KEY = 'feint_fighter_record_v1';

export function createInitialRecordBook(): FighterRecordBook {
  return {
    elo: 1000,
    wins: 0,
    losses: 0,
    draws: 0,
    kos: 0,
    streak: 0,
    bestStreak: 0,
    medals: [],
    recentBouts: [],
  };
}

export function getBeltForElo(elo: number): BeltRank {
  let current = BELT_RANKS[0];
  for (const rank of BELT_RANKS) {
    if (elo >= rank.minElo) current = rank;
  }
  return current;
}

export function calculateEloDelta(
  myElo: number,
  opponentElo: number,
  outcome: 'W' | 'L' | 'D',
  kFactor = 32
): number {
  const expected = 1 / (1 + 10 ** ((opponentElo - myElo) / 400));
  const actual = outcome === 'W' ? 1 : outcome === 'D' ? 0.5 : 0;
  return Math.round(kFactor * (actual - expected));
}

export function recordRingBoutResult(
  prev: FighterRecordBook,
  input: {
    opponentName: string;
    opponentElo: number;
    outcome: 'W' | 'L' | 'D';
    verdict: string;
    isKo: boolean;
    perfectDodges: number;
    hpLeft: number;
  }
): { next: FighterRecordBook; eloDelta: number; newlyUnlocked: HonorMedal[] } {
  const eloDelta = calculateEloDelta(
    prev.elo,
    input.opponentElo,
    input.outcome
  );
  const nextElo = Math.max(600, prev.elo + eloDelta);
  const nextStreak = input.outcome === 'W' ? prev.streak + 1 : 0;
  const medalSet = new Set(prev.medals);
  const unlockedIds: string[] = [];

  const grant = (id: string) => {
    if (!medalSet.has(id)) {
      medalSet.add(id);
      unlockedIds.push(id);
    }
  };

  grant('first_bell');
  if (input.outcome === 'W' && input.isKo) grant('ko_artist');
  if (input.perfectDodges >= 5) grant('untouchable');
  if (input.outcome === 'W' && input.hpLeft >= 75) grant('iron_guard');
  if (nextElo >= 1200) grant('contender_belt');
  if (nextStreak >= 3) grant('streak_3');

  const next: FighterRecordBook = {
    elo: nextElo,
    wins: prev.wins + (input.outcome === 'W' ? 1 : 0),
    losses: prev.losses + (input.outcome === 'L' ? 1 : 0),
    draws: prev.draws + (input.outcome === 'D' ? 1 : 0),
    kos: prev.kos + (input.outcome === 'W' && input.isKo ? 1 : 0),
    streak: nextStreak,
    bestStreak: Math.max(prev.bestStreak, nextStreak),
    medals: Array.from(medalSet),
    recentBouts: [
      {
        ts: Date.now(),
        opponent: input.opponentName,
        result: input.outcome,
        verdict: input.verdict,
        eloDelta,
      },
      ...prev.recentBouts.slice(0, 9),
    ],
  };

  const newlyUnlocked = HONOR_MEDALS.filter((m) => unlockedIds.includes(m.id));
  return { next, eloDelta, newlyUnlocked };
}
