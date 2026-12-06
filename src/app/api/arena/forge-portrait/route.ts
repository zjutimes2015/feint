/**
 * Replicate-powered Fan Forge custom American-comic fighter portrait generator.
 * POST /api/arena/forge-portrait  body: { name, style?, traits?, device_id }
 */
import { checkAndConsumeReplicateQuota } from '@/lib/brawlverse/ai-quota';
import { checkRate, clientIp } from '@/lib/brawlverse/db';
import { checkArenaGate, entitlements } from '@/lib/brawlverse/entitlements';
import { json, preflight, readJson } from '@/lib/brawlverse/http';
import { resolveIdentity } from '@/lib/brawlverse/identity';
import {
  buildFighterPortraitPrompt,
  generateComicImage,
  replicateConfigured,
} from '@/lib/brawlverse/replicate';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(req: Request) {
  return preflight(req);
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

  const name = String(body.name ?? '').trim();
  if (name.length < 2 || name.length > 40) {
    return json({ error: 'name must be 2-40 characters' }, 400, req);
  }

  const ent = await entitlements(identity.key);
  const gate = checkArenaGate({ kind: 'commentary', entitlements: ent });
  if (!gate.allowed) {
    return json(
      {
        error:
          'Custom comic fighter portrait generation requires Ringside membership or higher.',
        code: gate.code,
        required_tier: gate.required_tier,
        upgrade_url: gate.upgrade_url,
      },
      403,
      req
    );
  }

  const prompt = buildFighterPortraitPrompt({
    name,
    style: String(body.style ?? ''),
    traits: String(body.traits ?? ''),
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
            ? 'Monthly AI art budget cap reached. Please try again next month.'
            : `Monthly custom portrait quota reached (${quota.used}/${quota.limit} for ${ent.tier}).`,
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
      aspectRatio: '3:4',
    });
    return json({ ok: true, model, prompt, image_url: imageUrl }, 200, req);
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
