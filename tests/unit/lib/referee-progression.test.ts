import { BOXING_LEGENDS } from '@/lib/coach/legends';
import {
  calculateEloDelta,
  createInitialRecordBook,
  getBeltForElo,
  recordRingBoutResult,
} from '@/lib/coach/progression';
import {
  createRingMatchState,
  launchStrike,
  resolveDefense,
  tickRingState,
} from '@/lib/ring/protocol';
import { evaluateBoutWithAiReferee } from '@/lib/ring/referee';
import { describe, expect, it } from 'vitest';

describe('8 Boxing Archetypes (6 Men + 2 Women Compliant Comic Roster)', () => {
  it('provides 8 legally-safe archetypes including 2 female champions with original portraits', () => {
    expect(BOXING_LEGENDS).toHaveLength(8);
    const women = BOXING_LEGENDS.filter((l) => l.division === 'women');
    expect(women).toHaveLength(2);
    expect(women.map((w) => w.id)).toEqual(['magnum-lotus', 'emerald-fury']);

    for (const leg of BOXING_LEGENDS) {
      expect(leg.portrait.startsWith('/brawlverse/assets/')).toBe(true);
      expect(leg.inspiredBy.length).toBeGreaterThan(5);
      expect(leg.zhInspiredBy.length).toBeGreaterThan(4);
    }
  });
});

describe('AI Boxing Referee (10-Point Must System)', () => {
  it('scores a clean dominant decision as Unanimous Decision (UD)', () => {
    let match = createRingMatchState('REF01', 'Alpha', 'Beta', 120, 1000);
    // Alpha lands 3 clean crosses + 2 perfect dodges
    match = launchStrike(match, 'A', 'cross', 2000);
    match = tickRingState(match, 3000);
    match = launchStrike(match, 'A', 'cross', 4000);
    match = tickRingState(match, 5000);
    match = launchStrike(match, 'B', 'jab', 6000);
    match = resolveDefense(match, 'A', 'slip', 6200);
    match = tickRingState(match, 200_000); // Time up

    const card = evaluateBoutWithAiReferee(match);
    expect(card.winner).toBe('A');
    expect(card.verdict).toBe('UD');
    expect(card.judges).toHaveLength(3);
    expect(card.judges.every((j) => j.scoreA === 10)).toBe(true);
  });

  it('recognizes KO verdicts cleanly', () => {
    let match = createRingMatchState('KO99', 'Alpha', 'Beta', 120, 1000);
    match = {
      ...match,
      players: { ...match.players, B: { ...match.players.B, hp: 10 } },
    };
    match = launchStrike(match, 'A', 'uppercut', 2000);
    match = tickRingState(match, 4000);
    const card = evaluateBoutWithAiReferee(match);
    expect(card.winner).toBe('A');
    expect(card.verdict).toBe('KO');
  });
});

describe('Elo Promotion & Permanent Medals', () => {
  it('calculates Elo gains, promotes belt tiers, and unlocks medals', () => {
    expect(getBeltForElo(1000).id).toBe('club');
    expect(getBeltForElo(1650).id).toBe('continental');
    expect(calculateEloDelta(1000, 1600, 'W')).toBeGreaterThan(25);

    let book = createInitialRecordBook();
    const res = recordRingBoutResult(book, {
      opponentName: 'IRON JAW',
      opponentElo: 1650,
      outcome: 'W',
      verdict: 'KO',
      isKo: true,
      perfectDodges: 6,
      hpLeft: 85,
    });
    book = res.next;
    expect(book.wins).toBe(1);
    expect(book.kos).toBe(1);
    expect(book.elo).toBeGreaterThan(1025);
    expect(book.medals).toContain('first_bell');
    expect(book.medals).toContain('ko_artist');
    expect(book.medals).toContain('untouchable');
    expect(book.medals).toContain('iron_guard');
    expect(res.newlyUnlocked.length).toBeGreaterThanOrEqual(4);
  });
});
