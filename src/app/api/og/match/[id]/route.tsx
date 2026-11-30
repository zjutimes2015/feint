import { FIGHTERS } from '@/lib/arena/fighters';
import { qOne } from '@/lib/brawlverse/db';
import { ImageResponse } from 'next/og';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface MatchOgRow {
  id: string;
  fighter_a: string;
  fighter_b: string;
  status: string;
  round_no: number;
  hp_a: number;
  hp_b: number;
  winner: string | null;
  mode: string;
  day_key: string;
  challenge_code: string;
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  let match: MatchOgRow | null = null;
  try {
    match = await qOne<MatchOgRow>(
      `SELECT id, fighter_a, fighter_b, status, round_no, hp_a, hp_b, winner, mode, day_key, challenge_code
       FROM arena_matches WHERE id = $1`,
      [id]
    );
  } catch {
    match = null;
  }

  const nameA = match
    ? (FIGHTERS[match.fighter_a]?.name ?? match.fighter_a.toUpperCase())
    : 'IRON JAW';
  const nameB = match
    ? (FIGHTERS[match.fighter_b]?.name ?? match.fighter_b.toUpperCase())
    : 'VIPER';
  const hpA = match ? Math.max(0, Math.min(100, match.hp_a)) : 100;
  const hpB = match ? Math.max(0, Math.min(100, match.hp_b)) : 0;
  const rounds = match?.round_no ?? 0;
  const isKo = Boolean(match && (hpA === 0 || hpB === 0));

  let headline = '1V1 ARENA BOUT';
  let badgeColor = '#facc15';
  if (match) {
    if (match.winner === 'A') {
      headline = isKo ? `${nameA} WINS BY KO!` : `${nameA} WINS ON POINTS`;
      badgeColor = '#22c55e';
    } else if (match.winner === 'B') {
      headline = isKo ? `${nameB} WINS BY KO!` : `${nameB} WINS ON POINTS`;
      badgeColor = '#ef4444';
    } else if (match.winner === 'draw') {
      headline = 'DOUBLE KNOCKDOWN — DRAW!';
      badgeColor = '#f59e0b';
    }
  }

  const modeLabel =
    match?.mode === 'daily'
      ? `DAILY GAUNTLET ${match.day_key || ''}`.trim()
      : match?.mode === 'challenge'
        ? `CHALLENGE ${match.challenge_code || ''}`.trim()
        : 'BRAWLVERSE ARENA';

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
        border: '14px solid #facc15',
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
            background: '#facc15',
            color: '#09090b',
            padding: '8px 20px',
            fontSize: 24,
            fontWeight: 900,
            letterSpacing: 2,
          }}
        >
          {modeLabel}
        </div>
        <div
          style={{
            display: 'flex',
            fontSize: 24,
            fontWeight: 800,
            color: '#a1a1aa',
            letterSpacing: 2,
          }}
        >
          ROUND {rounds} / 15
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 28,
        }}
      >
        <div
          style={{
            display: 'flex',
            fontSize: 56,
            fontWeight: 900,
            color: badgeColor,
            letterSpacing: -1,
          }}
        >
          {headline}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 32,
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              flex: 1,
              background: '#18181b',
              border: '4px solid #3f3f46',
              padding: '24px 28px',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', fontSize: 34, fontWeight: 900 }}>
              {nameA}
            </div>
            <div
              style={{
                display: 'flex',
                width: '100%',
                height: 20,
                background: '#27272a',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  width: `${hpA}%`,
                  height: '100%',
                  background: '#22c55e',
                }}
              />
            </div>
            <div style={{ display: 'flex', fontSize: 22, color: '#d4d4d8' }}>
              HP {hpA} / 100
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              fontSize: 44,
              fontWeight: 900,
              color: '#facc15',
            }}
          >
            VS
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              flex: 1,
              background: '#18181b',
              border: '4px solid #3f3f46',
              padding: '24px 28px',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', fontSize: 34, fontWeight: 900 }}>
              {nameB}
            </div>
            <div
              style={{
                display: 'flex',
                width: '100%',
                height: 20,
                background: '#27272a',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  width: `${hpB}%`,
                  height: '100%',
                  background: '#ef4444',
                }}
              />
            </div>
            <div style={{ display: 'flex', fontSize: 22, color: '#d4d4d8' }}>
              HP {hpB} / 100
            </div>
          </div>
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
          STEP INTO THE RING → FEINT.TV/ARENA
        </div>
      </div>
    </div>,
    { width: 1200, height: 630 }
  );
}
