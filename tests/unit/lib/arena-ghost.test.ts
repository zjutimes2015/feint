import { initialState } from '@/lib/arena/engine';
import {
  buildGhostProfile,
  chooseGhostMove,
  embedGhostInScenario,
  extractGhostFromScenario,
  maskPlayerHandle,
} from '@/lib/arena/ghost';
import { fullStart, parseStart } from '@/lib/arena/rng';
import { describe, expect, it } from 'vitest';

describe('ghost pvp engine', () => {
  it('masks player handles cleanly without leaking full user or device ids', () => {
    expect(maskPlayerHandle('u:user_9876abcd')).toBe('GHOST #ABCD');
    expect(maskPlayerHandle('fp-1234567890ef')).toBe('GHOST #90EF');
  });

  it('builds empirical move weights, favorite opener, and Elo-scaled counter rate', () => {
    const ghost = buildGhostProfile({
      sourcePlayer: 'u:champ1234',
      fighter: 'viper',
      rating: 1500,
      wins: 18,
      recentMoves: ['feint', 'feint', 'hook', 'hook', 'hook', 'jab'],
      firstRoundMoves: ['feint', 'feint', 'jab'],
    });

    expect(ghost.label).toBe('GHOST #1234 • 1500 ELO');
    expect(ghost.opener).toBe('feint');
    expect(ghost.counter_rate).toBe(0.45);
    expect(ghost.move_weights.hook).toBeCloseTo(0.5, 3);
    expect(ghost.move_weights.feint).toBeCloseTo(1 / 3, 3);
  });

  it('uses signature opener on Round 1 and counters repeated player moves deterministically', () => {
    const ghost = buildGhostProfile({
      sourcePlayer: 'u:test9999',
      fighter: 'iron_jaw',
      rating: 1400,
      wins: 10,
      recentMoves: ['hook', 'hook', 'cross', 'jab'],
      firstRoundMoves: ['feint'],
    });

    // Round 1 low rand -> triggers signature opener
    expect(
      chooseGhostMove(ghost, 1, [], initialState(), initialState(), () => 0.1)
    ).toBe('feint');

    // Repeated block -> ghost counters with feint
    expect(
      chooseGhostMove(
        ghost,
        3,
        ['block', 'block'],
        initialState(),
        initialState(),
        () => 0.1
      )
    ).toBe('feint');

    // Low stamina -> safely falls back to taunt/block without crashing
    const exhausted = { ...initialState(), stamina: 0 };
    expect(
      chooseGhostMove(ghost, 4, [], exhausted, initialState(), () => 0.5)
    ).toBe('taunt');
  });

  it('embeds and extracts GhostProfile inside scenario_json without breaking parseStart', () => {
    const ghost = buildGhostProfile({
      sourcePlayer: 'u:abc9876',
      fighter: 'la_reina',
      rating: 1200,
      wins: 5,
      recentMoves: ['taunt', 'hook', 'cross', 'feint'],
    });
    const json = embedGhostInScenario(fullStart(), ghost);
    expect(parseStart(json)).toEqual(fullStart());
    expect(extractGhostFromScenario(json)).toEqual(ghost);
    expect(extractGhostFromScenario('{}')).toBeNull();
  });
});
