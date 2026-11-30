/**
 * Ghost PvP (异步真人幽灵对战) — pure deterministic opponent model.
 *
 * Extracts a compact tactical snapshot from a real player's historical
 * `arena_rounds` (move frequency distribution + favorite opener + Elo-scaled
 * counter-read sharpness) so other players can fight their playstyle
 * asynchronously with zero matchmaking wait or WebSockets.
 */
import { MOVES, isValidMove, type FighterState, type MoveId } from './engine';
import { FIGHTERS, FIGHTER_SLUGS } from './fighters';
import type { MatchStart } from './rng';

export interface GhostProfile {
  source_player: string;
  label: string;
  rating: number;
  wins: number;
  fighter: string;
  opener: MoveId;
  counter_rate: number;
  move_weights: Partial<Record<MoveId, number>>;
}

export function maskPlayerHandle(playerKey: string): string {
  const clean = playerKey
    .replace(/^(u:|ghost:)/, '')
    .replace(/[^a-zA-Z0-9]/g, '');
  const tag = (clean.slice(-4) || '0001').toUpperCase();
  return `GHOST #${tag}`;
}

/**
 * Builds a GhostProfile from a real player's recent move history.
 * Falls back to the fighter's favored moves if history is sparse.
 */
export function buildGhostProfile(input: {
  sourcePlayer: string;
  fighter: string;
  rating: number;
  wins: number;
  recentMoves: string[];
  firstRoundMoves?: string[];
}): GhostProfile {
  const fighter = input.fighter in FIGHTERS ? input.fighter : FIGHTER_SLUGS[0];
  const counts: Partial<Record<MoveId, number>> = {};
  let total = 0;

  for (const m of input.recentMoves) {
    if (isValidMove(m)) {
      counts[m] = (counts[m] ?? 0) + 1;
      total++;
    }
  }

  // Fallback weights if player has < 3 recorded moves
  if (total < 3) {
    const p = FIGHTERS[fighter];
    for (const f of p.favored) {
      counts[f] = (counts[f] ?? 0) + 3;
      total += 3;
    }
    counts.jab = (counts.jab ?? 0) + 2;
    counts.block = (counts.block ?? 0) + 2;
    counts.feint = (counts.feint ?? 0) + 1;
    total += 5;
  }

  const move_weights: Partial<Record<MoveId, number>> = {};
  for (const [move, count] of Object.entries(counts)) {
    move_weights[move as MoveId] = Number(((count ?? 0) / total).toFixed(4));
  }

  // Determine most common Round 1 opener
  const openerCounts: Partial<Record<MoveId, number>> = {};
  for (const m of input.firstRoundMoves ?? []) {
    if (isValidMove(m)) {
      openerCounts[m] = (openerCounts[m] ?? 0) + 1;
    }
  }
  let opener: MoveId = FIGHTERS[fighter].favored[0] ?? 'jab';
  let bestOpenerCount = 0;
  for (const [move, count] of Object.entries(openerCounts)) {
    if ((count ?? 0) > bestOpenerCount) {
      bestOpenerCount = count ?? 0;
      opener = move as MoveId;
    }
  }

  // Higher-rated ghosts read repeated moves sharper (20% at 1000 -> 45% at 1500+)
  const eloBoost = Math.max(
    0,
    Math.min(0.25, ((input.rating - 1000) / 500) * 0.25)
  );
  const counter_rate = Number((0.2 + eloBoost).toFixed(3));
  const rating = Math.round(input.rating || 1000);

  return {
    source_player: input.sourcePlayer,
    label: `${maskPlayerHandle(input.sourcePlayer)} • ${rating} ELO`,
    rating,
    wins: input.wins || 0,
    fighter,
    opener,
    counter_rate,
    move_weights,
  };
}

/**
 * Selects the Ghost's move deterministically given the seeded RNG.
 */
export function chooseGhostMove(
  ghost: GhostProfile,
  roundNo: number,
  playerHistory: MoveId[],
  ghostState: FighterState,
  _playerState: FighterState,
  rand: () => number = Math.random
): MoveId {
  // 1. Signature opener on Round 1 (45% chance if stamina permits)
  if (
    roundNo === 1 &&
    ghostState.stamina >= MOVES[ghost.opener].stamina &&
    rand() < 0.45
  ) {
    return ghost.opener;
  }

  // 2. Elo-scaled counter-read on repeated player moves
  const n = playerHistory.length;
  if (n >= 2 && playerHistory[n - 1] === playerHistory[n - 2]) {
    if (rand() < ghost.counter_rate) {
      const last = playerHistory[n - 1];
      const def = MOVES[last];
      if (def.kind === 'strike') {
        if (def.speed <= 2 && ghostState.stamina >= MOVES.dodge.stamina) {
          return 'dodge';
        }
        if (ghostState.stamina >= MOVES.block.stamina) return 'block';
      }
      if (def.kind === 'defense' && ghostState.stamina >= MOVES.feint.stamina) {
        return 'feint';
      }
      if (ghostState.stamina >= MOVES.jab.stamina) return 'jab';
    }
  }

  // 3. Weighted sample from the real player's move distribution (filtered by stamina)
  const entries = (
    Object.entries(ghost.move_weights) as [MoveId, number][]
  ).filter(
    ([m, w]) =>
      w > 0 && isValidMove(m) && ghostState.stamina >= MOVES[m].stamina
  );

  if (entries.length === 0) {
    return ghostState.stamina >= MOVES.block.stamina ? 'block' : 'taunt';
  }

  const totalWeight = entries.reduce((sum, [, w]) => sum + w, 0);
  let pick = rand() * totalWeight;
  for (const [m, w] of entries) {
    pick -= w;
    if (pick <= 0) return m;
  }
  return entries[entries.length - 1][0];
}

export function embedGhostInScenario(
  start: MatchStart,
  ghost: GhostProfile
): string {
  return JSON.stringify({ ...start, ghost });
}

export function extractGhostFromScenario(
  scenarioJson: string | null | undefined
): GhostProfile | null {
  if (!scenarioJson) return null;
  try {
    const parsed = JSON.parse(scenarioJson) as { ghost?: GhostProfile };
    if (
      parsed.ghost &&
      typeof parsed.ghost.label === 'string' &&
      typeof parsed.ghost.move_weights === 'object'
    ) {
      return parsed.ghost;
    }
    return null;
  } catch {
    return null;
  }
}
