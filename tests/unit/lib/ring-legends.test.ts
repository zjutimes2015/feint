import { BOXING_LEGENDS, getLegendById } from '@/lib/coach/legends';
import {
  createRingMatchState,
  launchStrike,
  resolveDefense,
  tickRingState,
} from '@/lib/ring/protocol';
import { describe, expect, it } from 'vitest';

describe('World Boxing Legends Library', () => {
  it('contains 8 complete bilingual archetypes (6 men + 2 women)', () => {
    expect(BOXING_LEGENDS).toHaveLength(8);
    const ids = BOXING_LEGENDS.map((l) => l.id);
    expect(ids).toContain('mike-tyson');
    expect(ids).toContain('evander-holyfield');
    expect(ids).toContain('muhammad-ali');
    expect(ids).toContain('floyd-mayweather');
    expect(ids).toContain('manny-pacquiao');
    expect(ids).toContain('vasiliy-lomachenko');
    expect(ids).toContain('magnum-lotus');
    expect(ids).toContain('emerald-fury');

    for (const legend of BOXING_LEGENDS) {
      expect(legend.portrait).toMatch(/^\/brawlverse\/assets\/.+\.jpg$/);
      expect(legend.en.mechanics.length).toBeGreaterThanOrEqual(4);
      expect(legend.zh.mechanics.length).toBeGreaterThanOrEqual(4);
      expect(legend.signatureCombos.length).toBeGreaterThanOrEqual(3);
    }
    expect(getLegendById('missing').id).toBe('mike-tyson');
  });
});

describe('Mode A Reaction-Window Ring Engine', () => {
  it('triggers a reaction window on strike and rewards Perfect Dodge with a 1.5x Counter Crit', () => {
    let state = createRingMatchState(
      'RING99',
      'Player A',
      'Player B',
      120,
      1000
    );

    // Player A throws a Cross (perfect defense = slip)
    state = launchStrike(state, 'A', 'cross', 2000);
    expect(state.incoming.B).not.toBeNull();
    expect(state.incoming.B?.perfectDefense).toBe('slip');

    // Player B executes a timely Slip -> 0 damage + Counter Crit window
    state = resolveDefense(state, 'B', 'slip', 2300);
    expect(state.incoming.B).toBeNull();
    expect(state.players.B.hp).toBe(100);
    expect(state.players.B.perfectDodges).toBe(1);
    expect(state.players.B.counterWindowUntilMs).toBeGreaterThan(2300);

    // Player B immediately counters with a Hook (18 * 1.5 = 27 dmg!)
    state = launchStrike(state, 'B', 'hook', 2600);
    expect(state.incoming.A?.isCounterCrit).toBe(true);
    expect(state.incoming.A?.damage).toBe(27);

    // Player A fails to react before expiry -> takes full 27 dmg
    state = tickRingState(state, 4000);
    expect(state.players.A.hp).toBe(73);
    expect(state.players.B.punchesLanded).toBe(1);
  });

  it('reduces damage by 70% on Guard Block and detects KO cleanly', () => {
    let state = createRingMatchState('KO2026', 'Tyson', 'Rival', 120, 1000);
    state = launchStrike(state, 'A', 'uppercut', 2000); // 22 dmg
    state = resolveDefense(state, 'B', 'guard', 2200);
    // 30% of 22 = 7 chip damage
    expect(state.players.B.hp).toBe(93);
    expect(state.players.B.blocks).toBe(1);

    // Low HP KO test
    state = {
      ...state,
      players: {
        ...state.players,
        B: { ...state.players.B, hp: 12, guardTight: false },
      },
    };
    state = launchStrike(state, 'A', 'cross', 3000);
    state = tickRingState(state, 4500);
    expect(state.status).toBe('finished');
    expect(state.winner).toBe('A');
    expect(state.winReason).toBe('ko');
  });
});
