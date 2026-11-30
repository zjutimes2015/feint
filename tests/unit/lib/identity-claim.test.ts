import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockQWrite } = vi.hoisted(() => ({
  mockQWrite: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({
  auth: {
    api: {
      getSession: vi.fn().mockResolvedValue(null),
    },
  },
}));

vi.mock('@/lib/brawlverse/db', () => ({
  qWrite: mockQWrite,
  sha: (s: string) => `sha:${s}`,
}));

import { claimGuestData } from '@/lib/brawlverse/identity';

describe('claimGuestData', () => {
  beforeEach(() => {
    mockQWrite.mockReset();
    mockQWrite.mockResolvedValue([]);
  });

  it('ignores missing userId or short deviceId without writing to DB', async () => {
    await claimGuestData('', 'valid-device-1234');
    await claimGuestData('user-1', 'short');
    expect(mockQWrite).not.toHaveBeenCalled();
  });

  it('migrates votes safely and merges all arena_* tables from guest hash to account key', async () => {
    await claimGuestData('user-42', 'fp-1234567890abcdef');

    const sqlCalls = mockQWrite.mock.calls.map(([sql, params]) => ({
      sql: String(sql),
      params,
    }));

    const expectedFrom = 'sha:fp-1234567890abcdef';
    const expectedTo = 'u:user-42';

    // Votes deduplication before update
    expect(
      sqlCalls.some(
        (c) =>
          c.sql.includes('DELETE FROM votes g') &&
          c.params?.[0] === expectedFrom &&
          c.params?.[1] === expectedTo
      )
    ).toBe(true);

    // Arena tables migrated
    for (const fragment of [
      'UPDATE arena_matches SET player_a = $2 WHERE player_a = $1',
      'UPDATE arena_matches SET player_b = $2 WHERE player_b = $1',
      'UPDATE arena_challenges SET created_by = $2 WHERE created_by = $1',
      'UPDATE arena_rankings u',
      'UPDATE arena_rankings SET player = $2 WHERE player = $1',
      'UPDATE arena_daily_runs u',
      'UPDATE arena_daily_runs SET player = $2 WHERE player = $1',
      'UPDATE arena_daily_streaks u',
      'UPDATE arena_daily_streaks SET player = $2 WHERE player = $1',
    ]) {
      expect(
        sqlCalls.some(
          (c) =>
            c.sql.includes(fragment) &&
            c.params?.[0] === expectedFrom &&
            c.params?.[1] === expectedTo
        )
      ).toBe(true);
    }
  });
});
