import {
  buildRankedLeaderboard,
  sanitizeProfilePayload,
} from '@/lib/ring/leaderboard';
import { describe, expect, it } from 'vitest';

describe('Cloud Fight Record & Global Top 50 Leaderboard', () => {
  it('sanitizes and clamps Elo/stats safely', () => {
    const clean = sanitizeProfilePayload({
      displayName: '  <b>IronMike</b>  ',
      elo: 99999,
      wins: -5,
      losses: 3,
      kos: 2,
      medals: ['first_bell', 'first_bell', 'ko_artist'],
    });
    expect(clean.elo).toBe(3000);
    expect(clean.wins).toBe(0);
    expect(clean.losses).toBe(3);
    expect(clean.medals).toEqual(['first_bell', 'ko_artist']);
    expect(clean.displayName).not.toContain('<');
  });

  it('ranks human players alongside the 8 Championship AI Legends and computes exact rank', () => {
    const { entries, myRank } = buildRankedLeaderboard(
      [
        {
          identity_key: 'user:champ',
          display_name: 'Michael Champ',
          elo: 2050,
          wins: 25,
          losses: 1,
          draws: 0,
          kos: 19,
          streak: 8,
          best_streak: 8,
          medals_json: JSON.stringify(['first_bell', 'ko_artist', 'streak_3']),
        },
      ],
      'user:champ',
      50
    );

    expect(myRank).toBe(1);
    expect(entries[0].displayName).toBe('Michael Champ');
    expect(entries[0].isMe).toBe(true);
    expect(entries[0].beltBadge).toBe('👑');
    expect(entries.length).toBe(9); // 1 human + 8 AI legends
  });
});
