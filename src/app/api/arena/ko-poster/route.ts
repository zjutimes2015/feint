/**
 * Replicate-powered post-match KO comic cover generator (cached per match_id).
 * POST /api/arena/ko-poster  body: { match_id, device_id }
 */
import { FIGHTERS } from '@/lib/arena/fighters';
import { checkAndConsumeReplicateQuota } from '@/lib/brawlverse/ai-quota';
import { checkRate, clientIp, qOne, qWrite } from '@/lib/brawlverse/db';
import { checkArenaGate, entitlements } from '@/lib/brawlverse/entitlements';
import { json, preflight, readJson } from '@/lib/brawlverse/http';
import { resolveIdentity } from '@/lib/brawlverse/identity';
import {
  buildKoPosterPrompt,
  generateComicImage,
  replicateConfigured,
} from '@/lib/brawlverse/replicate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(req: Request) {
  return preflight(req);
}

interface MatchPosterRow {
  id: string;
  player_a: string;
  fighter_a: string;
  fighter_b: string;
  status: string;
  winner: string | null;
  round_no: number;
}

interface CachedPosterRow {
  model: string;
  prompt: string;
  image_url: string;
}

export async function POST(req: Request) {
  if (!(await checkRate(clientIp(req)))) {
    return json({ error: 'rate limited: slow down' }, 429, req);
  }

  let body: Record<string, unknown>;
  try {
    body = await readJson<Record<string, unknown>>(req);
  } catch {
    return json({ error: 'bad json' }, 400, req);
  }

  const identity = await resolveIdentity(req, String(body.device_id ?? ''));
  if (!identity) return json({ error: 'device_id required' }, 400, req);

  const matchId = String(body.match_id ?? '').trim();
  if (!matchId) return json({ error: 'match_id required' }, 400, req);

  const match = await qOne<MatchPosterRow>(
    `SELECT id, player_a, fighter_a, fighter_b, status, winner, round_no
     FROM arena_matches WHERE id = $1`,
    [matchId]
  );
  if (!match) return json({ error: 'match not found' }, 404, req);
  if (match.player_a !== identity.key) {
    return json({ error: 'not your match' }, 403, req);
  }
  if (match.status !== 'done') {
    return json({ error: 'finish the fight first' }, 409, req);
  }

  const ent = await entitlements(identity.key);
  const gate = checkArenaGate({ kind: 'commentary', entitlements: ent });
  if (!gate.allowed) {
    return json(
      {
        error:
          'AI KO comic poster generation requires Ringside membership or higher.',
        code: gate.code,
        required_tier: gate.required_tier,
        upgrade_url: gate.upgrade_url,
      },
      403,
      req
    );
  }

  const cached = await qOne<CachedPosterRow>(
    'SELECT model, prompt, image_url FROM arena_ko_posters WHERE match_id = $1',
    [matchId]
  );
  if (cached) {
    return json(
      {
        ok: true,
        cached: true,
        model: cached.model,
        prompt: cached.prompt,
        image_url: cached.image_url,
      },
      200,
      req
    );
  }

  const lastRound = await qOne<{ move_a: string; move_b: string }>(
    `SELECT move_a, move_b FROM arena_rounds
     WHERE match_id = $1 ORDER BY round_no DESC LIMIT 1`,
    [matchId]
  );

  const nameA =
    FIGHTERS[match.fighter_a]?.name ?? match.fighter_a.toUpperCase();
  const nameB =
    FIGHTERS[match.fighter_b]?.name ?? match.fighter_b.toUpperCase();
  const winnerIsB = match.winner === 'B';
  const prompt = buildKoPosterPrompt({
    winnerName: winnerIsB ? nameB : nameA,
    loserName: winnerIsB ? nameA : nameB,
    winningMove: winnerIsB
      ? lastRound?.move_b || 'uppercut'
      : lastRound?.move_a || 'hook',
    roundNo: match.round_no || 1,
  });

  if (!replicateConfigured()) {
    return json(
      {
        error: 'replicate not configured (REPLICATE_API_TOKEN missing)',
        prompt,
      },
      501,
      req
    );
  }

  const quota = await checkAndConsumeReplicateQuota(identity.key, ent.tier);
  if (!quota.allowed) {
    return json(
      {
        error:
          quota.reason === 'global_budget'
            ? 'Monthly AI poster budget cap reached. Please try again next month.'
            : `Monthly KO poster quota reached (${quota.used}/${quota.limit} for ${ent.tier}).`,
        code: 'AI_IMAGE_QUOTA_EXCEEDED',
        quota,
      },
      429,
      req
    );
  }

  try {
    const { model, imageUrl } = await generateComicImage({
      prompt,
      aspectRatio: '16:9',
    });
    await qWrite(
      `INSERT INTO arena_ko_posters (match_id, model, prompt, image_url, created_at)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (match_id) DO NOTHING`,
      [matchId, model, prompt, imageUrl, Date.now() / 1000]
    );
    return json(
      { ok: true, cached: false, model, prompt, image_url: imageUrl },
      200,
      req
    );
  } catch (e: any) {
    return json(
      {
        error: 'replicate error: ' + String(e?.message ?? e).slice(0, 200),
      },
      502,
      req
    );
  }
}
