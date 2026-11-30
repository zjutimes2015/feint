import {
  MOVES,
  initialState,
  isValidMove,
  resolveRound,
} from '@/lib/arena/engine';
import { describe, expect, it } from 'vitest';

describe('arena engine', () => {
  it('validates known moves and rejects unknown moves', () => {
    expect(isValidMove('jab')).toBe(true);
    expect(isValidMove('feint')).toBe(true);
    expect(isValidMove('hadouken')).toBe(false);
  });

  it('does not mutate input fighter states', () => {
    const a = initialState();
    const b = initialState();
    resolveRound(a, b, 'jab', 'cross', 'IRON JAW', 'VIPER');
    expect(a).toEqual(initialState());
    expect(b).toEqual(initialState());
  });

  it('applies READ debuff when feint catches defense, amplifying next hit by 50% and breaking dodge', () => {
    const r1 = resolveRound(
      initialState(),
      initialState(),
      'feint',
      'block',
      'VIPER',
      'IRON JAW'
    );
    expect(r1.stateB.read).toBe(true);
    expect(r1.damageToA).toBe(0);
    expect(r1.damageToB).toBe(0);

    // Next round: VIPER throws hook (16 dmg * 1.5 = 24), IRON JAW tries dodge -> fails under READ (30% = 7)
    const r2 = resolveRound(
      r1.stateA,
      r1.stateB,
      'hook',
      'dodge',
      'VIPER',
      'IRON JAW'
    );
    expect(r2.stateB.read).toBe(false);
    expect(r2.damageToB).toBe(Math.round(Math.round(16 * 1.5) * 0.3));
  });

  it('dodges slow strikes completely and halves fast strikes', () => {
    const slow = resolveRound(
      initialState(),
      initialState(),
      'uppercut',
      'dodge',
      'SLEDGE',
      'VOLT'
    );
    expect(slow.damageToB).toBe(0);

    const fast = resolveRound(
      initialState(),
      initialState(),
      'jab',
      'dodge',
      'SLEDGE',
      'VOLT'
    );
    expect(fast.damageToB).toBe(Math.round(MOVES.jab.damage * 0.5));
  });

  it('ducks high strikes completely but eats low strikes in full', () => {
    const high = resolveRound(
      initialState(),
      initialState(),
      'hook',
      'duck',
      'IRON JAW',
      'MONSOON'
    );
    expect(high.damageToB).toBe(0);

    const low = resolveRound(
      initialState(),
      initialState(),
      'body',
      'duck',
      'IRON JAW',
      'MONSOON'
    );
    expect(low.damageToB).toBe(MOVES.body.damage);
  });

  it('deals double damage when catching a taunting opponent', () => {
    const res = resolveRound(
      initialState(),
      initialState(),
      'cross',
      'taunt',
      'IRON JAW',
      'LA REINA'
    );
    expect(res.damageToB).toBe(MOVES.cross.damage * 2);
    expect(res.stateB.hype).toBe(30);
  });

  it('triggers Finisher at 100 hype for 35 base damage and resets hype', () => {
    const a = { ...initialState(), hype: 100 };
    const b = initialState();
    const res = resolveRound(a, b, 'jab', 'feint', 'LA REINA', 'VIPER');
    expect(res.finisher).toEqual(['A']);
    expect(res.damageToB).toBe(35);
    expect(res.stateA.hype).toBe(MOVES.jab.hype);
  });

  it('prevents slower opponent from striking when faster fighter scores KO', () => {
    const a = { ...initialState(), hp: 5 };
    const b = { ...initialState(), hp: 5 };
    // jab (speed 5) strikes before uppercut (speed 1)
    const res = resolveRound(a, b, 'jab', 'uppercut', 'VOLT', 'SLEDGE');
    expect(res.ko).toBe('A');
    expect(res.stateB.hp).toBe(0);
    expect(res.damageToA).toBe(0);
    expect(res.stateA.hp).toBe(5);
  });

  it('fails move cleanly when stamina is insufficient and still regenerates stamina', () => {
    const a = { ...initialState(), stamina: 5 };
    const b = initialState();
    const res = resolveRound(a, b, 'uppercut', 'block', 'SLEDGE', 'IRON JAW');
    expect(res.damageToB).toBe(0);
    expect(res.stateA.stamina).toBe(15);
    expect(res.events.some((line) => line.includes('体力不支'))).toBe(true);
  });
});
