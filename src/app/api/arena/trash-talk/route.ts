/**
 * Pre-fight comic trash-talk & rivalry hype generator (OpenRouter + deterministic fallback).
 * POST /api/arena/trash-talk  body: { fighter_a, fighter_b, locale?: 'en' | 'zh' }
 */
import {
  FIGHTERS,
  isValidFighter,
  normalizeFighterSlug,
} from '@/lib/arena/fighters';
import { checkRate, clientIp } from '@/lib/brawlverse/db';
import { json, preflight, readJson } from '@/lib/brawlverse/http';
import {
  generateOpenRouterJson,
  openrouterConfigured,
} from '@/lib/brawlverse/openrouter';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(req: Request) {
  return preflight(req);
}

interface TrashTalkPayload {
  line_a: string;
  line_b: string;
  tagline: string;
}

function fallbackTrashTalk(
  slugA: string,
  slugB: string,
  locale: 'en' | 'zh'
): TrashTalkPayload {
  const a = FIGHTERS[slugA];
  const b = FIGHTERS[slugB];
  if (locale === 'zh') {
    return {
      line_a: `${a.name}：「${b.name}，你的破绽我三回合前就看穿了，准备吃我一记重拳！」`,
      line_b: `${b.name}：「少废话，${a.name}！上台看看谁先倒下！」`,
      tagline: `${a.name}（${a.style.split('：')[0]}）VS ${b.name}（${b.style.split('：')[0]}）—— 宿命对决！`,
    };
  }
  return {
    line_a: `${a.name}: "Keep your guard high, ${b.name} — one feint and it's lights out!"`,
    line_b: `${b.name}: "Talk is cheap, ${a.name}. Step into the ring and prove it."`,
    tagline: `${a.name} VS ${b.name} — NEON RING SHOWDOWN!`,
  };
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

  const rawA = String(body.fighter_a ?? '');
  const rawB = String(body.fighter_b ?? '');
  const slugA = normalizeFighterSlug(rawA) ?? rawA;
  const slugB = normalizeFighterSlug(rawB) ?? rawB;
  if (!isValidFighter(slugA) || !isValidFighter(slugB)) {
    return json({ error: 'invalid fighter_a or fighter_b' }, 400, req);
  }

  const locale: 'en' | 'zh' = body.locale === 'zh' ? 'zh' : 'en';
  const fallback = fallbackTrashTalk(slugA, slugB, locale);

  if (!openrouterConfigured()) {
    return json(
      { ok: true, provider: 'comic-fallback', trash_talk: fallback },
      200,
      req
    );
  }

  const a = FIGHTERS[slugA];
  const b = FIGHTERS[slugB];
  try {
    const { provider, data } = await generateOpenRouterJson<TrashTalkPayload>(
      [
        'You write punchy American-comic boxing pre-fight trash talk for BRAWLVERSE (feint.tv).',
        `Output language: ${locale === 'zh' ? 'Simplified Chinese' : 'English'}.`,
        'Return ONLY valid JSON with keys: line_a (string), line_b (string), tagline (string). Keep each under 22 words.',
        `Fighter A: ${a.name} (${a.style})`,
        `Fighter B: ${b.name} (${b.style})`,
      ].join('\n'),
      { timeoutMs: 7000 }
    );
    if (data.line_a && data.line_b && data.tagline) {
      return json({ ok: true, provider, trash_talk: data }, 200, req);
    }
  } catch {
    // Fall back cleanly
  }

  return json(
    { ok: true, provider: 'comic-fallback', trash_talk: fallback },
    200,
    req
  );
}
