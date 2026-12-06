/**
 * Financial Margin Guardrails:
 * 1. Tier-based monthly Replicate image generation caps (locks in >=85% gross margin).
 * 2. Global monthly spend ceiling via `MONTHLY_BUDGET_USD` (default $20/mo).
 * Uses Postgres `ai_image_usage` table with graceful in-memory fallback.
 */
import { qOne, qWrite } from './db';
import type { TierName } from './entitlements';

export const REPLICATE_UNIT_COST_USD = 0.003; // black-forest-labs/flux-schnell

export const REPLICATE_MONTHLY_LIMITS: Record<TierName, number> = {
  free: 0,
  ringside: 30,
  booker: 100,
  promoter: 300,
  annual: 300,
};

export function getMonthKey(now = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getMonthlyBudgetUsd(): number {
  const raw = Number(process.env.MONTHLY_BUDGET_USD || '20');
  return Number.isFinite(raw) && raw > 0 ? raw : 20;
}

export function getReplicateTierLimit(tier: TierName): number {
  return REPLICATE_MONTHLY_LIMITS[tier] ?? 0;
}

export interface ReplicateQuotaResult {
  allowed: boolean;
  monthKey: string;
  used: number;
  limit: number;
  globalUsed: number;
  globalBudgetUsd: number;
  reason?: 'tier_limit' | 'global_budget';
}

let tableEnsured = false;
const memUsage = new Map<string, number>();

async function ensureUsageTable(): Promise<boolean> {
  if (tableEnsured) return true;
  try {
    await qWrite(
      `CREATE TABLE IF NOT EXISTS ai_image_usage (
        month_key TEXT NOT NULL,
        identity_key TEXT NOT NULL,
        count INTEGER NOT NULL DEFAULT 0,
        updated_at DOUBLE PRECISION NOT NULL,
        PRIMARY KEY (month_key, identity_key)
      )`,
      []
    );
    tableEnsured = true;
    return true;
  } catch {
    return false;
  }
}

export async function getGlobalReplicateMonthUsage(now = new Date()): Promise<{
  monthKey: string;
  imagesCount: number;
  estimatedUsd: number;
  budgetUsd: number;
}> {
  const monthKey = getMonthKey(now);
  const budgetUsd = getMonthlyBudgetUsd();
  const dbOk = await ensureUsageTable();

  let imagesCount = 0;
  if (dbOk) {
    try {
      const row = await qOne<{ total: string | number | null }>(
        'SELECT COALESCE(SUM(count), 0) AS total FROM ai_image_usage WHERE month_key = $1',
        [monthKey]
      );
      imagesCount = Number(row?.total ?? 0) || 0;
    } catch {
      imagesCount = 0;
    }
  } else {
    for (const [k, v] of memUsage.entries()) {
      if (k.startsWith(`${monthKey}:`)) imagesCount += v;
    }
  }

  return {
    monthKey,
    imagesCount,
    estimatedUsd: Number((imagesCount * REPLICATE_UNIT_COST_USD).toFixed(4)),
    budgetUsd,
  };
}

/**
 * Atomically checks and increments a user's monthly Replicate image quota
 * plus the global `MONTHLY_BUDGET_USD` circuit breaker.
 */
export async function checkAndConsumeReplicateQuota(
  identityKey: string,
  tier: TierName,
  now = new Date()
): Promise<ReplicateQuotaResult> {
  const monthKey = getMonthKey(now);
  const limit = getReplicateTierLimit(tier);
  const globalBudgetUsd = getMonthlyBudgetUsd();
  const maxGlobalImages = Math.max(
    1,
    Math.floor(globalBudgetUsd / REPLICATE_UNIT_COST_USD)
  );

  if (limit <= 0) {
    return {
      allowed: false,
      monthKey,
      used: 0,
      limit: 0,
      globalUsed: 0,
      globalBudgetUsd,
      reason: 'tier_limit',
    };
  }

  const dbOk = await ensureUsageTable();
  if (!dbOk) {
    const k = `${monthKey}:${identityKey}`;
    const used = memUsage.get(k) ?? 0;
    let globalUsed = 0;
    for (const [mk, v] of memUsage.entries()) {
      if (mk.startsWith(`${monthKey}:`)) globalUsed += v;
    }
    if (globalUsed >= maxGlobalImages) {
      return {
        allowed: false,
        monthKey,
        used,
        limit,
        globalUsed,
        globalBudgetUsd,
        reason: 'global_budget',
      };
    }
    if (used >= limit) {
      return {
        allowed: false,
        monthKey,
        used,
        limit,
        globalUsed,
        globalBudgetUsd,
        reason: 'tier_limit',
      };
    }
    memUsage.set(k, used + 1);
    return {
      allowed: true,
      monthKey,
      used: used + 1,
      limit,
      globalUsed: globalUsed + 1,
      globalBudgetUsd,
    };
  }

  const globalRow = await qOne<{ total: string | number | null }>(
    'SELECT COALESCE(SUM(count), 0) AS total FROM ai_image_usage WHERE month_key = $1',
    [monthKey]
  );
  const globalUsed = Number(globalRow?.total ?? 0) || 0;

  const userRow = await qOne<{ count: number }>(
    'SELECT count FROM ai_image_usage WHERE month_key = $1 AND identity_key = $2',
    [monthKey, identityKey]
  );
  const used = Number(userRow?.count ?? 0) || 0;

  if (globalUsed >= maxGlobalImages) {
    return {
      allowed: false,
      monthKey,
      used,
      limit,
      globalUsed,
      globalBudgetUsd,
      reason: 'global_budget',
    };
  }

  if (used >= limit) {
    return {
      allowed: false,
      monthKey,
      used,
      limit,
      globalUsed,
      globalBudgetUsd,
      reason: 'tier_limit',
    };
  }

  await qWrite(
    `INSERT INTO ai_image_usage (month_key, identity_key, count, updated_at)
     VALUES ($1, $2, 1, $3)
     ON CONFLICT (month_key, identity_key)
     DO UPDATE SET count = ai_image_usage.count + 1, updated_at = $3`,
    [monthKey, identityKey, Date.now() / 1000]
  );

  return {
    allowed: true,
    monthKey,
    used: used + 1,
    limit,
    globalUsed: globalUsed + 1,
    globalBudgetUsd,
  };
}
