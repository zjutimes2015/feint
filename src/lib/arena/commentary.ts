/**
 * Post-match comic announcer commentary & tactical recap.
 *
 * Design:
 * - Deterministic tactical analyzer runs with zero external dependencies.
 * - If OPENAI_API_KEY or DEEPSEEK_API_KEY is configured, upgrades the copy
 *   via Vercel AI SDK with a strict timeout and falls back cleanly on error.
 */
import {
  getOpenRouterModel,
  openrouterConfigured,
} from '@/lib/brawlverse/openrouter';
import { createDeepSeek } from '@ai-sdk/deepseek';
import { createOpenAI } from '@ai-sdk/openai';
import { generateText } from 'ai';
import { FIGHTERS } from './fighters';

export interface CommentaryMatchInput {
  id: string;
  fighter_a: string;
  fighter_b: string;
  winner: string | null;
  round_no: number;
  hp_a: number;
  hp_b: number;
  mode: string;
}

export interface CommentaryRoundInput {
  round_no: number;
  move_a: string;
  move_b: string;
  log_json: string;
  hp_a: number;
  hp_b: number;
  hype_a: number;
  hype_b: number;
}

export interface MatchCommentary {
  headline: string;
  announcer_lines: string[];
  turning_point: { round: number; summary: string } | null;
  tactical_tip: string;
  stats: {
    rounds: number;
    feints_landed: number;
    stamina_whiffs: number;
    biggest_hit: number;
  };
}

function parseLogs(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

/**
 * Pure deterministic tactical analyzer — always available as fallback and
 * unit-testable without LLM keys.
 */
export function buildTacticalCommentary(
  match: CommentaryMatchInput,
  rounds: CommentaryRoundInput[]
): MatchCommentary {
  const nameA =
    FIGHTERS[match.fighter_a]?.name ?? match.fighter_a.toUpperCase();
  const nameB =
    FIGHTERS[match.fighter_b]?.name ?? match.fighter_b.toUpperCase();
  const isKo = match.hp_a <= 0 || match.hp_b <= 0;

  let prevHpA = 100;
  let prevHpB = 100;
  let biggestHit = 0;
  let turningRound = 0;
  let turningSummary = '';
  let feintsLanded = 0;
  let staminaWhiffs = 0;

  for (const r of rounds) {
    const logs = parseLogs(r.log_json);
    const dmgToB = Math.max(0, prevHpB - r.hp_b);
    const dmgToA = Math.max(0, prevHpA - r.hp_a);
    const peak = Math.max(dmgToB, dmgToA);

    if (peak > biggestHit) {
      biggestHit = peak;
      turningRound = r.round_no;
      turningSummary =
        dmgToB >= dmgToA
          ? `Round ${r.round_no}: ${nameA}'s ${r.move_a} cracked ${nameB} for ${dmgToB} HP.`
          : `Round ${r.round_no}: ${nameB}'s ${r.move_b} punished ${nameA} for ${dmgToA} HP.`;
    }

    if (logs.some((l) => l.includes('佯攻得手'))) feintsLanded++;
    if (logs.some((l) => l.includes('体力不支'))) staminaWhiffs++;

    prevHpA = r.hp_a;
    prevHpB = r.hp_b;
  }

  let headline = `${nameA} VS ${nameB} — ${match.round_no} ROUNDS OF CHAOS`;
  if (match.winner === 'A') {
    headline = isKo
      ? `LIGHTS OUT! ${nameA} STOPS ${nameB} IN ROUND ${match.round_no}!`
      : `${nameA} OUTBOXES ${nameB} ON THE CARDS!`;
  } else if (match.winner === 'B') {
    headline = isKo
      ? `UPSET KO! ${nameB} FLATLINES ${nameA} IN ROUND ${match.round_no}!`
      : `${nameB} STEALS THE DECISION OVER ${nameA}!`;
  } else if (match.winner === 'draw') {
    headline = `DOUBLE KNOCKDOWN! ${nameA} & ${nameB} SPLIT THE RING!`;
  }

  const announcerLines: string[] = [
    `${nameA} (${match.hp_a} HP) and ${nameB} (${match.hp_b} HP) went ${match.round_no} rounds in BRAWLVERSE ${match.mode.toUpperCase()} mode.`,
    turningRound > 0
      ? `The crowd lost its mind in Round ${turningRound} — ${turningSummary}`
      : 'Both fighters traded cautious reads from bell to bell.',
    feintsLanded > 0
      ? `${feintsLanded} clean feint read(s) shifted the momentum of the bout.`
      : 'Zero feint reads landed — pure brawling power decided this one.',
  ];

  let tacticalTip =
    'Mix in a Feint whenever the opponent leans on Block or Dodge to unlock +50% READ damage.';
  if (staminaWhiffs > 0) {
    tacticalTip = `You gassed out ${staminaWhiffs} time(s). Weave in low-cost Jab or Block turns to avoid whiffing heavy strikes.`;
  } else if (match.winner === 'B' && feintsLanded === 0) {
    tacticalTip =
      'You never broke their guard with a Feint. Read their defense once before committing to Hook or Uppercut.';
  } else if (match.winner === 'A' && biggestHit >= 25) {
    tacticalTip = `Clinical execution — your ${biggestHit}-HP burst sealed the fight. Export this Challenge Code to see if friends can beat your HP margin.`;
  }

  return {
    headline,
    announcer_lines: announcerLines,
    turning_point:
      turningRound > 0
        ? { round: turningRound, summary: turningSummary }
        : null,
    tactical_tip: tacticalTip,
    stats: {
      rounds: rounds.length || match.round_no,
      feints_landed: feintsLanded,
      stamina_whiffs: staminaWhiffs,
      biggest_hit: biggestHit,
    },
  };
}

/**
 * Generates commentary using a configured LLM provider when available,
 * gracefully falling back to the deterministic tactical engine.
 */
export async function generateMatchCommentary(
  match: CommentaryMatchInput,
  rounds: CommentaryRoundInput[]
): Promise<{ provider: string; commentary: MatchCommentary }> {
  const baseline = buildTacticalCommentary(match, rounds);

  const useOpenRouter = openrouterConfigured();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  const deepseekKey = process.env.DEEPSEEK_API_KEY?.trim();
  if (!useOpenRouter && !openaiKey && !deepseekKey) {
    return { provider: 'tactical-engine', commentary: baseline };
  }

  try {
    let model: Parameters<typeof generateText>[0]['model'];
    let provider: string;
    if (useOpenRouter) {
      const or = getOpenRouterModel();
      model = or.model;
      provider = or.provider;
    } else if (openaiKey) {
      model = createOpenAI({ apiKey: openaiKey })('gpt-4o-mini');
      provider = 'openai:gpt-4o-mini';
    } else {
      model = createDeepSeek({ apiKey: deepseekKey })('deepseek-chat');
      provider = 'deepseek:deepseek-chat';
    }

    const compactRounds = rounds
      .slice(0, 15)
      .map(
        (r) =>
          `R${r.round_no}: A=${r.move_a}(HP ${r.hp_a}), B=${r.move_b}(HP ${r.hp_b})`
      )
      .join('\n');

    const { text } = await generateText({
      model,
      abortSignal: AbortSignal.timeout(8000),
      prompt: [
        'You are the ringside comic-book boxing announcer for BRAWLVERSE (feint.tv).',
        'Return ONLY valid JSON with keys: headline (string), announcer_lines (array of 3 punchy strings), tactical_tip (string).',
        `Match: ${match.fighter_a} vs ${match.fighter_b}, winner=${match.winner}, rounds=${match.round_no}, finalHP=${match.hp_a}-${match.hp_b}.`,
        `Stats: feints=${baseline.stats.feints_landed}, whiffs=${baseline.stats.stamina_whiffs}, biggestHit=${baseline.stats.biggest_hit}.`,
        `Rounds:\n${compactRounds}`,
      ].join('\n'),
    });

    const cleaned = text.replace(/^```json\s*|\s*```$/g, '').trim();
    const parsed = JSON.parse(cleaned) as Partial<MatchCommentary>;

    if (
      typeof parsed.headline === 'string' &&
      Array.isArray(parsed.announcer_lines) &&
      parsed.announcer_lines.length > 0 &&
      typeof parsed.tactical_tip === 'string'
    ) {
      return {
        provider,
        commentary: {
          ...baseline,
          headline: parsed.headline,
          announcer_lines: parsed.announcer_lines.slice(0, 3).map(String),
          tactical_tip: parsed.tactical_tip,
        },
      };
    }
  } catch {
    // Fall back silently to deterministic tactical engine
  }

  return { provider: 'tactical-engine', commentary: baseline };
}
