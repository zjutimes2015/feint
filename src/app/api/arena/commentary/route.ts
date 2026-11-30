/**
 * Post-match AI announcer commentary & tactical recap endpoint.
 * POST /api/arena/commentary  body: { match_id, device_id }
 *
 * - Enforces Ringside+ entitlement gate (configurable via ARENA_PAYWALL_ENFORCE)
 * - Caches generated commentary per match_id in arena_commentary (no duplicate LLM spend)
 * - Gracefully degrades to deterministic tactical engine if no LLM key is set
 */
import {
  generateMatchCommentary,
  type CommentaryMatchInput,
  type CommentaryRoundInput,
  type MatchCommentary,
} from '@/lib/arena/commentary';
import { checkRate, clientIp, qAll, qOne, qWrite } from '@/lib/brawlverse/db';
import { checkArenaGate, entitlements } from '@/lib/brawlverse/entitlements';
import { json, preflight, readJson } from '@/lib/brawlverse/http';
import { resolveIdentity } from '@/lib/brawlverse/identity';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(req: Request) {
  return preflight(req);
}

interface MatchWithOwner extends CommentaryMatchInput {
  player_a: string;
  status: string;
}

interface CachedCommentaryRow {
  provider: string;
  commentary_json: string;
}

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await readJson<Record<string, unknown>>(req);
  } catch {
    return json({ error: 'bad json' }, 400, req);
  }

  const identity = await resolveIdentity(req, String(body.device_id ?? ''));
  if (!identity) return json({ error: 'device_id required' }, 400, req);

  if (!(await checkRate(clientIp(req)))) {
    return json({ error: 'rate limited: slow down' }, 429, req);
  }

  const matchId = String(body.match_id ?? '').trim();
  if (!matchId) return json({ error: 'match_id required' }, 400, req);

  const match = await qOne<MatchWithOwner>(
    `SELECT id, player_a, fighter_a, fighter_b, status, winner, round_no, hp_a, hp_b, mode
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
        error: gate.message,
        code: gate.code,
        required_tier: gate.required_tier,
        upgrade_url: gate.upgrade_url,
      },
      403,
      req
    );
  }

  const cached = await qOne<CachedCommentaryRow>(
    'SELECT provider, commentary_json FROM arena_commentary WHERE match_id = $1',
    [matchId]
  );
  if (cached) {
    try {
      const commentary = JSON.parse(cached.commentary_json) as MatchCommentary;
      return json(
        { ok: true, cached: true, provider: cached.provider, commentary },
        200,
        req
      );
    } catch {
      // Regenerate if cached JSON is somehow malformed
    }
  }

  const rounds = await qAll<CommentaryRoundInput>(
    `SELECT round_no, move_a, move_b, log_json, hp_a, hp_b, hype_a, hype_b
     FROM arena_rounds WHERE match_id = $1 ORDER BY round_no ASC`,
    [matchId]
  );

  const { provider, commentary } = await generateMatchCommentary(match, rounds);

  await qWrite(
    `INSERT INTO arena_commentary (match_id, provider, commentary_json, created_at)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (match_id) DO NOTHING`,
    [matchId, provider, JSON.stringify(commentary), Date.now() / 1000]
  );

  return json({ ok: true, cached: false, provider, commentary }, 200, req);
}
