/**
 * Cloud Fight Record Sync & Global Top 50 Belt Leaderboard API.
 * - GET  /api/ring/leaderboard?device_id=...  -> Top 50 rankings + caller's cloud profile
 * - POST /api/ring/leaderboard                -> Upsert caller's Elo, W-L-D, KOs, and Medals
 */
import { checkRate, clientIp, qAll, qOne, qWrite } from '@/lib/brawlverse/db';
import { json, preflight, readJson } from '@/lib/brawlverse/http';
import { resolveIdentity } from '@/lib/brawlverse/identity';
import {
  buildRankedLeaderboard,
  sanitizeProfilePayload,
  type RawProfileRow,
} from '@/lib/ring/leaderboard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

let tableReady = false;

async function ensureProfilesTable(): Promise<boolean> {
  if (tableReady) return true;
  try {
    await qWrite(
      `CREATE TABLE IF NOT EXISTS ring_fighter_profiles (
        identity_key TEXT PRIMARY KEY,
        display_name TEXT NOT NULL,
        elo INTEGER NOT NULL DEFAULT 1000,
        wins INTEGER NOT NULL DEFAULT 0,
        losses INTEGER NOT NULL DEFAULT 0,
        draws INTEGER NOT NULL DEFAULT 0,
        kos INTEGER NOT NULL DEFAULT 0,
        streak INTEGER NOT NULL DEFAULT 0,
        best_streak INTEGER NOT NULL DEFAULT 0,
        medals_json TEXT NOT NULL DEFAULT '[]',
        updated_at DOUBLE PRECISION NOT NULL
      )`,
      []
    );
    tableReady = true;
    return true;
  } catch {
    return false;
  }
}

export async function OPTIONS(req: Request) {
  return preflight(req);
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const deviceId = url.searchParams.get('device_id') || '';
  const identity = await resolveIdentity(req, deviceId).catch(() => null);
  const dbOk = await ensureProfilesTable();

  let rows: RawProfileRow[] = [];
  let myRow: RawProfileRow | null = null;

  if (dbOk) {
    try {
      rows = await qAll<RawProfileRow>(
        `SELECT identity_key, display_name, elo, wins, losses, draws, kos, streak, best_streak, medals_json
         FROM ring_fighter_profiles
         ORDER BY elo DESC, wins DESC, kos DESC
         LIMIT 100`,
        []
      );
      if (identity) {
        myRow = await qOne<RawProfileRow>(
          `SELECT identity_key, display_name, elo, wins, losses, draws, kos, streak, best_streak, medals_json
           FROM ring_fighter_profiles
           WHERE identity_key = $1`,
          [identity.key]
        );
      }
    } catch {
      rows = [];
    }
  }

  const { entries, myRank } = buildRankedLeaderboard(rows, identity?.key, 50);

  let myProfile = null;
  if (myRow) {
    let medals: string[] = [];
    try {
      const parsed = JSON.parse(myRow.medals_json);
      if (Array.isArray(parsed)) medals = parsed.map(String);
    } catch {
      medals = [];
    }
    myProfile = {
      displayName: myRow.display_name,
      elo: myRow.elo,
      wins: myRow.wins,
      losses: myRow.losses,
      draws: myRow.draws,
      kos: myRow.kos,
      streak: myRow.streak,
      bestStreak: myRow.best_streak,
      medals,
    };
  }

  return json(
    {
      ok: true,
      cloudSynced: dbOk,
      myRank,
      myProfile,
      leaderboard: entries,
    },
    200,
    req
  );
}

export async function POST(req: Request) {
  if (!(await checkRate(clientIp(req)))) {
    return json({ error: 'rate_limited' }, 429, req);
  }

  let body: Record<string, unknown>;
  try {
    body = await readJson<Record<string, unknown>>(req);
  } catch {
    return json({ error: 'invalid_json' }, 400, req);
  }

  const identity = await resolveIdentity(req, String(body.device_id ?? ''));
  if (!identity) {
    return json({ error: 'device_id_required' }, 400, req);
  }

  const clean = sanitizeProfilePayload(body);
  const dbOk = await ensureProfilesTable();
  if (!dbOk) {
    const { entries, myRank } = buildRankedLeaderboard([], identity.key, 50);
    return json(
      { ok: true, cloudSynced: false, myRank, leaderboard: entries },
      200,
      req
    );
  }

  await qWrite(
    `INSERT INTO ring_fighter_profiles
       (identity_key, display_name, elo, wins, losses, draws, kos, streak, best_streak, medals_json, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     ON CONFLICT (identity_key) DO UPDATE SET
       display_name = EXCLUDED.display_name,
       elo = EXCLUDED.elo,
       wins = EXCLUDED.wins,
       losses = EXCLUDED.losses,
       draws = EXCLUDED.draws,
       kos = EXCLUDED.kos,
       streak = EXCLUDED.streak,
       best_streak = EXCLUDED.best_streak,
       medals_json = EXCLUDED.medals_json,
       updated_at = EXCLUDED.updated_at`,
    [
      identity.key,
      clean.displayName,
      clean.elo,
      clean.wins,
      clean.losses,
      clean.draws,
      clean.kos,
      clean.streak,
      clean.bestStreak,
      JSON.stringify(clean.medals),
      Date.now() / 1000,
    ]
  );

  const rows = await qAll<RawProfileRow>(
    `SELECT identity_key, display_name, elo, wins, losses, draws, kos, streak, best_streak, medals_json
     FROM ring_fighter_profiles
     ORDER BY elo DESC, wins DESC, kos DESC
     LIMIT 100`,
    []
  );
  const { entries, myRank } = buildRankedLeaderboard(rows, identity.key, 50);

  return json(
    {
      ok: true,
      cloudSynced: true,
      myRank,
      leaderboard: entries,
    },
    200,
    req
  );
}
