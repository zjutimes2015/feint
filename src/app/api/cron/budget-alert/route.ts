/**
 * Daily API Budget & Balance Alert Cron (`GET /api/cron/budget-alert`)
 * - Checks OpenRouter live prepaid credit balance (`GET /api/v1/credits`)
 * - Checks Replicate monthly image spend against `MONTHLY_BUDGET_USD`
 * - Pushes alerts to `FEISHU_WEBHOOK_URL` (and `OPS_ALERT_WEBHOOK` if set)
 *   whenever OpenRouter remaining < $5, Replicate >= 80% budget, or `?force=1`.
 */
import { getGlobalReplicateMonthUsage } from '@/lib/brawlverse/ai-quota';
import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface OpenRouterCredits {
  configured: boolean;
  totalCreditsUsd: number | null;
  totalUsageUsd: number | null;
  remainingUsd: number | null;
  error?: string;
}

async function fetchOpenRouterCredits(): Promise<OpenRouterCredits> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim() || '';
  if (!apiKey) {
    return {
      configured: false,
      totalCreditsUsd: null,
      totalUsageUsd: null,
      remainingUsd: null,
    };
  }

  try {
    const res = await fetch('https://openrouter.ai/api/v1/credits', {
      headers: { Authorization: `Bearer ${apiKey}` },
      cache: 'no-store',
    });
    if (!res.ok) {
      return {
        configured: true,
        totalCreditsUsd: null,
        totalUsageUsd: null,
        remainingUsd: null,
        error: `HTTP ${res.status}`,
      };
    }
    const json = (await res.json()) as {
      data?: { total_credits?: number; total_usage?: number };
    };
    const total = Number(json.data?.total_credits ?? 0);
    const usage = Number(json.data?.total_usage ?? 0);
    return {
      configured: true,
      totalCreditsUsd: Number(total.toFixed(4)),
      totalUsageUsd: Number(usage.toFixed(4)),
      remainingUsd: Number(Math.max(0, total - usage).toFixed(4)),
    };
  } catch (err) {
    return {
      configured: true,
      totalCreditsUsd: null,
      totalUsageUsd: null,
      remainingUsd: null,
      error: err instanceof Error ? err.message : 'fetch_failed',
    };
  }
}

async function sendFeishuAlert(text: string): Promise<boolean> {
  const url =
    process.env.FEISHU_WEBHOOK_URL?.trim() ||
    process.env.OPS_ALERT_WEBHOOK?.trim() ||
    '';
  if (!url) return false;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        msg_type: 'text',
        content: { text },
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function GET(req: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim() || '';
  const url = new URL(req.url);
  if (cronSecret) {
    const authHeader = req.headers.get('authorization') || '';
    const querySecret = url.searchParams.get('secret') || '';
    const ok =
      authHeader === `Bearer ${cronSecret}` || querySecret === cronSecret;
    if (!ok) {
      return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    }
  }

  const forceNotify = url.searchParams.get('force') === '1';
  const lowBalanceThreshold = Number(
    process.env.OPENROUTER_LOW_BALANCE_USD || '5'
  );

  const [openrouter, replicate] = await Promise.all([
    fetchOpenRouterCredits(),
    getGlobalReplicateMonthUsage(),
  ]);

  const alerts: string[] = [];
  if (
    openrouter.configured &&
    openrouter.remainingUsd !== null &&
    openrouter.remainingUsd < lowBalanceThreshold
  ) {
    alerts.push(
      `⚠️ OpenRouter 余额告急：剩余 $${openrouter.remainingUsd}（低于阈值 $${lowBalanceThreshold}），请及时充值！`
    );
  }
  if (openrouter.error) {
    alerts.push(`⚠️ OpenRouter 余额查询异常：${openrouter.error}`);
  }

  const replicatePct =
    replicate.budgetUsd > 0
      ? Math.round((replicate.estimatedUsd / replicate.budgetUsd) * 100)
      : 0;
  if (replicatePct >= 80) {
    alerts.push(
      `⚠️ Replicate 本月生图支出已达预算 ${replicatePct}%（${replicate.imagesCount} 张 ≈ $${replicate.estimatedUsd} / $${replicate.budgetUsd}）`
    );
  }

  let feishuSent = false;
  if (alerts.length > 0 || forceNotify) {
    const lines = [
      `🥊 FEINT (www.feint.tv) 每日费用与余额播报 (${replicate.monthKey})`,
      `• OpenRouter 剩余余额：${openrouter.remainingUsd !== null ? `$${openrouter.remainingUsd}` : openrouter.configured ? '查询失败' : '未配置'}`,
      `• Replicate 本月生图：${replicate.imagesCount} 张（约 $${replicate.estimatedUsd} / 上限 $${replicate.budgetUsd}，占比 ${replicatePct}%）`,
      alerts.length > 0
        ? `\n🚨 触发告警：\n${alerts.join('\n')}`
        : '\n✅ 所有 API 余额与预算均处于健康区间（80%+ 毛利率安全线内）。',
    ];
    feishuSent = await sendFeishuAlert(lines.join('\n'));
  }

  return NextResponse.json({
    ok: true,
    openrouter,
    replicate,
    alerts,
    feishuSent,
  });
}
