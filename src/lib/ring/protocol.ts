/**
 * Mode A: Reaction-Window Live 1v1 Shadowboxing Ring Engine.
 * Shared pure TypeScript protocol & authoritative combat resolver used by both
 * the Cloudflare Durable Object Worker (`workers/ring-room`) and the Next.js UI.
 */

export type RingSlot = 'A' | 'B';
export type RingStrikeType = 'jab' | 'cross' | 'hook' | 'uppercut';
export type RingDefenseType = 'slip' | 'duck' | 'guard';

export interface StrikeSpec {
  type: RingStrikeType;
  damage: number;
  staminaCost: number;
  reactionWindowMs: number;
  perfectDefense: 'slip' | 'duck';
}

export const STRIKE_SPECS: Record<RingStrikeType, StrikeSpec> = {
  jab: {
    type: 'jab',
    damage: 10,
    staminaCost: 8,
    reactionWindowMs: 560,
    perfectDefense: 'slip',
  },
  cross: {
    type: 'cross',
    damage: 15,
    staminaCost: 13,
    reactionWindowMs: 640,
    perfectDefense: 'slip',
  },
  hook: {
    type: 'hook',
    damage: 18,
    staminaCost: 16,
    reactionWindowMs: 700,
    perfectDefense: 'duck',
  },
  uppercut: {
    type: 'uppercut',
    damage: 22,
    staminaCost: 20,
    reactionWindowMs: 740,
    perfectDefense: 'duck',
  },
};

export interface IncomingStrike {
  id: string;
  attacker: RingSlot;
  defender: RingSlot;
  strike: RingStrikeType;
  damage: number;
  isCounterCrit: boolean;
  perfectDefense: 'slip' | 'duck';
  createdAtMs: number;
  expiresAtMs: number;
}

export interface RingFighterState {
  slot: RingSlot;
  name: string;
  hp: number;
  maxHp: number;
  stamina: number;
  guardTight: boolean;
  punchesLanded: number;
  perfectDodges: number;
  blocks: number;
  counterWindowUntilMs: number;
  lastStrikeAtMs: number;
}

export interface RingEventLog {
  ts: number;
  kind:
    | 'strike_launched'
    | 'perfect_dodge'
    | 'blocked'
    | 'hit_landed'
    | 'ko'
    | 'decision';
  actor: RingSlot;
  detail: string;
  damage?: number;
}

export interface RingMatchState {
  roomCode: string;
  status: 'waiting' | 'fighting' | 'finished';
  roundSeconds: number;
  startedAtMs: number;
  endsAtMs: number;
  players: Record<RingSlot, RingFighterState>;
  incoming: Record<RingSlot, IncomingStrike | null>;
  winner: RingSlot | 'draw' | null;
  winReason: 'ko' | 'decision' | null;
  lastEvent: RingEventLog | null;
}

const STRIKE_COOLDOWN_MS = 480;
const COUNTER_WINDOW_MS = 1800;
const COUNTER_CRIT_MULT = 1.5;

export function createFighter(slot: RingSlot, name: string): RingFighterState {
  return {
    slot,
    name,
    hp: 100,
    maxHp: 100,
    stamina: 100,
    guardTight: true,
    punchesLanded: 0,
    perfectDodges: 0,
    blocks: 0,
    counterWindowUntilMs: 0,
    lastStrikeAtMs: 0,
  };
}

export function createRingMatchState(
  roomCode: string,
  nameA = 'Fighter A',
  nameB = 'Fighter B',
  roundSeconds = 120,
  nowMs = Date.now()
): RingMatchState {
  return {
    roomCode: roomCode.toUpperCase(),
    status: 'fighting',
    roundSeconds,
    startedAtMs: nowMs,
    endsAtMs: nowMs + roundSeconds * 1000,
    players: {
      A: createFighter('A', nameA),
      B: createFighter('B', nameB),
    },
    incoming: { A: null, B: null },
    winner: null,
    winReason: null,
    lastEvent: null,
  };
}

export function otherSlot(slot: RingSlot): RingSlot {
  return slot === 'A' ? 'B' : 'A';
}

/** Launches a strike from `attacker` toward `defender`, creating a live reaction window. */
export function launchStrike(
  prev: RingMatchState,
  attacker: RingSlot,
  strikeType: RingStrikeType,
  nowMs: number
): RingMatchState {
  if (prev.status !== 'fighting') return prev;
  const spec = STRIKE_SPECS[strikeType];
  const atk = prev.players[attacker];
  const defender = otherSlot(attacker);

  if (nowMs - atk.lastStrikeAtMs < STRIKE_COOLDOWN_MS) return prev;
  if (prev.incoming[defender] !== null) return prev; // Only 1 active reaction alert at a time

  const isCounterCrit = atk.counterWindowUntilMs > nowMs;
  const damage = isCounterCrit
    ? Math.round(spec.damage * COUNTER_CRIT_MULT)
    : spec.damage;

  const nextAtk: RingFighterState = {
    ...atk,
    stamina: Math.max(0, atk.stamina - spec.staminaCost),
    lastStrikeAtMs: nowMs,
    counterWindowUntilMs: isCounterCrit ? 0 : atk.counterWindowUntilMs,
  };

  const strikeObj: IncomingStrike = {
    id: `${attacker}-${nowMs}`,
    attacker,
    defender,
    strike: strikeType,
    damage,
    isCounterCrit,
    perfectDefense: spec.perfectDefense,
    createdAtMs: nowMs,
    expiresAtMs: nowMs + spec.reactionWindowMs,
  };

  return {
    ...prev,
    players: { ...prev.players, [attacker]: nextAtk },
    incoming: { ...prev.incoming, [defender]: strikeObj },
    lastEvent: {
      ts: nowMs,
      kind: 'strike_launched',
      actor: attacker,
      detail: isCounterCrit
        ? `COUNTER_${strikeType.toUpperCase()}`
        : strikeType.toUpperCase(),
    },
  };
}

/** Resolves an active incoming strike when the defender reacts with Slip, Duck, or Guard. */
export function resolveDefense(
  prev: RingMatchState,
  defender: RingSlot,
  defense: RingDefenseType,
  nowMs: number
): RingMatchState {
  if (prev.status !== 'fighting') return prev;
  const inc = prev.incoming[defender];
  if (!inc || nowMs > inc.expiresAtMs) return prev;

  const def = prev.players[defender];
  const atk = prev.players[inc.attacker];

  // Perfect Dodge (Slip vs Straight, Duck vs High Hook/Uppercut)
  if (defense === inc.perfectDefense) {
    const nextDef: RingFighterState = {
      ...def,
      stamina: Math.min(100, def.stamina + 15),
      perfectDodges: def.perfectDodges + 1,
      counterWindowUntilMs: nowMs + COUNTER_WINDOW_MS,
    };
    return {
      ...prev,
      players: { ...prev.players, [defender]: nextDef },
      incoming: { ...prev.incoming, [defender]: null },
      lastEvent: {
        ts: nowMs,
        kind: 'perfect_dodge',
        actor: defender,
        detail: `${defense.toUpperCase()}_PERFECT`,
        damage: 0,
      },
    };
  }

  // Guard Block (70% damage reduction)
  if (defense === 'guard') {
    const chip = Math.max(2, Math.round(inc.damage * 0.3));
    const nextHp = Math.max(0, def.hp - chip);
    const nextDef: RingFighterState = {
      ...def,
      hp: nextHp,
      blocks: def.blocks + 1,
    };
    const nextAtk: RingFighterState = {
      ...atk,
      punchesLanded: atk.punchesLanded + 1,
    };
    const isKo = nextHp <= 0;
    return {
      ...prev,
      status: isKo ? 'finished' : prev.status,
      winner: isKo ? inc.attacker : null,
      winReason: isKo ? 'ko' : null,
      players: {
        ...prev.players,
        [defender]: nextDef,
        [inc.attacker]: nextAtk,
      },
      incoming: { ...prev.incoming, [defender]: null },
      lastEvent: {
        ts: nowMs,
        kind: isKo ? 'ko' : 'blocked',
        actor: defender,
        detail: `GUARD_BLOCK`,
        damage: chip,
      },
    };
  }

  // Wrong dodge direction (grazing 60% damage)
  const graze = Math.round(inc.damage * 0.6);
  const nextHp = Math.max(0, def.hp - graze);
  const isKo = nextHp <= 0;
  return {
    ...prev,
    status: isKo ? 'finished' : prev.status,
    winner: isKo ? inc.attacker : null,
    winReason: isKo ? 'ko' : null,
    players: {
      ...prev.players,
      [defender]: { ...def, hp: nextHp },
      [inc.attacker]: { ...atk, punchesLanded: atk.punchesLanded + 1 },
    },
    incoming: { ...prev.incoming, [defender]: null },
    lastEvent: {
      ts: nowMs,
      kind: isKo ? 'ko' : 'hit_landed',
      actor: inc.attacker,
      detail: `GRAZED_${inc.strike.toUpperCase()}`,
      damage: graze,
    },
  };
}

/** Resolves any expired reaction windows (full hit) and checks round clock expiry. */
export function tickRingState(
  prev: RingMatchState,
  nowMs: number
): RingMatchState {
  if (prev.status !== 'fighting') return prev;
  let next = prev;

  for (const defender of ['A', 'B'] as const) {
    const inc = next.incoming[defender];
    if (!inc || nowMs < inc.expiresAtMs) continue;

    const def = next.players[defender];
    const atk = next.players[inc.attacker];
    // Dropping your guard adds +25% penalty on clean hits
    const finalDmg = def.guardTight
      ? inc.damage
      : Math.round(inc.damage * 1.25);
    const nextHp = Math.max(0, def.hp - finalDmg);
    const isKo = nextHp <= 0;

    next = {
      ...next,
      status: isKo ? 'finished' : next.status,
      winner: isKo ? inc.attacker : next.winner,
      winReason: isKo ? 'ko' : next.winReason,
      players: {
        ...next.players,
        [defender]: { ...def, hp: nextHp },
        [inc.attacker]: { ...atk, punchesLanded: atk.punchesLanded + 1 },
      },
      incoming: { ...next.incoming, [defender]: null },
      lastEvent: {
        ts: nowMs,
        kind: isKo ? 'ko' : 'hit_landed',
        actor: inc.attacker,
        detail: inc.isCounterCrit
          ? `COUNTER_${inc.strike.toUpperCase()}`
          : inc.strike.toUpperCase(),
        damage: finalDmg,
      },
    };
    if (isKo) return next;
  }

  // Passive stamina regeneration (+2/tick caller) and round timer decision
  if (nowMs >= next.endsAtMs) {
    const hpA = next.players.A.hp;
    const hpB = next.players.B.hp;
    const winner: RingSlot | 'draw' =
      hpA > hpB ? 'A' : hpB > hpA ? 'B' : 'draw';
    return {
      ...next,
      status: 'finished',
      winner,
      winReason: 'decision',
      incoming: { A: null, B: null },
      lastEvent: {
        ts: nowMs,
        kind: 'decision',
        actor: winner === 'B' ? 'B' : 'A',
        detail: 'TIME_UP',
      },
    };
  }

  return next;
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}
