import { FIGHTERS } from '@/lib/arena/fighters';
import { normalizeCode, parseStart } from '@/lib/arena/rng';
import { qOne } from '@/lib/brawlverse/db';
import { ImageResponse } from 'next/og';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface ChallengeOgRow {
  code: string;
  fighter_a: string;
  fighter_b: string;
  start_json: string;
  source_mode: string;
  plays: number;
  wins: number;
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code: rawCode } = await context.params;
  const code = normalizeCode(rawCode || '') || 'ARENA';

  let ch: ChallengeOgRow | null = null;
  try {
    ch = await qOne<ChallengeOgRow>(
      `SELECT code, fighter_a, fighter_b, start_json, source_mode, plays, wins
       FROM arena_challenges WHERE code = $1`,
      [code]
    );
  } catch {
    ch = null;
  }

  const nameA = ch
    ? (FIGHTERS[ch.fighter_a]?.name ?? ch.fighter_a.toUpperCase())
    : 'IRON JAW';
  const nameB = ch
    ? (FIGHTERS[ch.fighter_b]?.name ?? ch.fighter_b.toUpperCase())
    : 'VIPER';
  const start = parseStart(ch?.start_json);
  const plays = ch?.plays ?? 0;
  const wins = ch?.wins ?? 0;
  const clearRate = plays > 0 ? Math.round((wins / plays) * 100) : 0;

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        background: '#09090b',
        color: '#fafafa',
        padding: '48px 56px',
        border: '14px solid #ef4444',
        fontFamily: 'sans-serif',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <div
          style={{
            display: 'flex',
            background: '#ef4444',
            color: '#fafafa',
            padding: '8px 20px',
            fontSize: 24,
            fontWeight: 900,
            letterSpacing: 2,
          }}
        >
          CHALLENGE CODE
        </div>
        <div
          style={{
            display: 'flex',
            fontSize: 24,
            fontWeight: 800,
            color: '#facc15',
            letterSpacing: 2,
          }}
        >
          {plays} PLAYS • {clearRate}% CLEAR RATE
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
        }}
      >
        <div
          style={{
            display: 'flex',
            fontSize: 88,
            fontWeight: 900,
            color: '#facc15',
            letterSpacing: 10,
          }}
        >
          {code}
        </div>
        <div
          style={{
            display: 'flex',
            fontSize: 42,
            fontWeight: 900,
            color: '#fafafa',
          }}
        >
          {nameA} ({start.hp_a} HP) VS {nameB} ({start.hp_b} HP)
        </div>
        <div
          style={{
            display: 'flex',
            fontSize: 26,
            color: '#a1a1aa',
          }}
        >
          Same AI seed. Same starting state. Can you beat this bout?
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderTop: '2px solid #27272a',
          paddingTop: 20,
          fontSize: 22,
          color: '#a1a1aa',
        }}
      >
        <div style={{ display: 'flex', fontWeight: 800, color: '#fafafa' }}>
          FEINT.TV • BRAWLVERSE
        </div>
        <div style={{ display: 'flex' }}>
          ACCEPT CHALLENGE → FEINT.TV/ARENA?CODE={code}
        </div>
      </div>
    </div>,
    { width: 1200, height: 630 }
  );
}
