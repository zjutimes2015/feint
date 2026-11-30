import { initialState } from '@/lib/arena/engine';
import {
  FIGHTERS,
  FIGHTER_SLUGS,
  chooseAiMove,
  isValidFighter,
  normalizeFighterSlug,
} from '@/lib/arena/fighters';
import {
  dailyScenario,
  hashToInt,
  makeCode,
  mulberry32,
  normalizeCode,
  parseStart,
  roundRng,
} from '@/lib/arena/rng';
import { describe, expect, it } from 'vitest';

describe('arena rng & deterministic scenarios', () => {
  it('produces identical hash and PRNG streams for identical seeds', () => {
    expect(hashToInt('daily:2026-11-30')).toBe(hashToInt('daily:2026-11-30'));
    const r1 = mulberry32(42);
    const r2 = mulberry32(42);
    expect([r1(), r1(), r1()]).toEqual([r2(), r2(), r2()]);

    const a = roundRng(12345, 3);
    const b = roundRng(12345, 3);
    expect(a()).toBe(b());
  });

  it('builds a deterministic Daily Gauntlet scenario with distinct fighters and endgame HP', () => {
    const s1 = dailyScenario('2026-11-30');
    const s2 = dailyScenario('2026-11-30');
    expect(s1).toEqual(s2);
    expect(s1.fighter_a).not.toBe(s1.fighter_b);
    expect(isValidFighter(s1.fighter_a)).toBe(true);
    expect(isValidFighter(s1.fighter_b)).toBe(true);
    expect(s1.start.hp_a).toBeGreaterThanOrEqual(55);
    expect(s1.start.hp_a).toBeLessThanOrEqual(74);
    expect(s1.start.hp_b).toBeGreaterThanOrEqual(55);
    expect(s1.start.hp_b).toBeLessThanOrEqual(74);
  });

  it('clamps and falls back safely in parseStart', () => {
    expect(parseStart(undefined)).toEqual({
      hp_a: 100,
      hp_b: 100,
      stamina_a: 100,
      stamina_b: 100,
      hype_a: 0,
      hype_b: 0,
    });
    expect(parseStart('{bad json')).toEqual({
      hp_a: 100,
      hp_b: 100,
      stamina_a: 100,
      stamina_b: 100,
      hype_a: 0,
      hype_b: 0,
    });
    expect(parseStart(JSON.stringify({ hp_a: 150, hp_b: -10 }))).toMatchObject({
      hp_a: 100,
      hp_b: 0,
    });
  });

  it('generates unambiguous 6-char challenge codes and normalizes user input', () => {
    for (let i = 0; i < 20; i++) {
      const code = makeCode();
      expect(code).toHaveLength(6);
      expect(code).not.toMatch(/[0O1I]/);
    }
    expect(normalizeCode(' ab-cd 23 ')).toBe('ABCD23');
  });
});

describe('arena fighters & normalization', () => {
  it('normalizes all 4 fighter identifier conventions to canonical FIGHTERS keys', () => {
    expect(FIGHTER_SLUGS).toHaveLength(8);
    expect(normalizeFighterSlug('ironJaw')).toBe('iron_jaw');
    expect(normalizeFighterSlug('iron-jaw')).toBe('iron_jaw');
    expect(normalizeFighterSlug('IRON JAW')).toBe('iron_jaw');
    expect(normalizeFighterSlug('professor')).toBe('the_professor');
    expect(normalizeFighterSlug('the-professor')).toBe('the_professor');
    expect(normalizeFighterSlug('goliath7')).toBe('goliath-7');
    expect(normalizeFighterSlug('goliath_7')).toBe('goliath-7');
    expect(normalizeFighterSlug('GOLIATH-7')).toBe('goliath-7');
    expect(normalizeFighterSlug('laReina')).toBe('la_reina');
    expect(normalizeFighterSlug('la-reina')).toBe('la_reina');
    expect(normalizeFighterSlug('unknown')).toBeNull();
    expect(normalizeFighterSlug('   ')).toBeNull();
  });

  it('selects deterministic AI moves and counters repeated player moves', () => {
    const p = FIGHTERS.viper;
    const m1 = chooseAiMove(
      p,
      ['block', 'block'],
      initialState(),
      initialState(),
      () => 0.05
    );
    expect(m1).toBe('feint');

    const m2 = chooseAiMove(
      p,
      ['uppercut', 'uppercut'],
      initialState(),
      initialState(),
      () => 0.05
    );
    expect(m2).toBe('dodge');
  });
});
