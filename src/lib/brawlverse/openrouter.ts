/**
 * Unified OpenRouter client for BRAWLVERSE (admin booker + Arena AI features).
 * Preserves the legacy `generateText(prompt, model)` signature for `api/admin`
 * and adds Vercel AI SDK helpers for Arena commentary & trash-talk.
 */
import { getBaseUrl } from '@/lib/urls';
import { createOpenAI } from '@ai-sdk/openai';
import { generateText as aiGenerateText } from 'ai';

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const ADMIN_DEFAULT_MODEL = 'openrouter/auto';
const TIMEOUT_MS = 60000;

export const DEFAULT_OPENROUTER_MODEL = 'google/gemini-2.5-flash';

export function openrouterConfigured(): boolean {
  return Boolean(process.env.OPENROUTER_API_KEY?.trim());
}

export function resolveOpenRouterModelId(override?: string): string {
  return (
    override?.trim() ||
    process.env.OPENROUTER_MODEL?.trim() ||
    DEFAULT_OPENROUTER_MODEL
  );
}

/** Legacy sync text generator used by `src/app/api/admin/route.ts`. */
export async function generateText(
  prompt: string,
  model?: string
): Promise<[string, string]> {
  const key = process.env.OPENROUTER_API_KEY || '';
  if (!key) throw new Error('OPENROUTER_API_KEY not set');
  const used = (model || '').trim() || ADMIN_DEFAULT_MODEL;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(OPENROUTER_URL, {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        Authorization: 'Bearer ' + key,
        'Content-Type': 'application/json',
        'HTTP-Referer': getBaseUrl(),
        'X-Title': 'BRAWLVERSE booker',
      },
      body: JSON.stringify({
        model: used,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!res.ok)
      throw new Error(
        `openrouter ${res.status}: ${(await res.text()).slice(0, 200)}`
      );
    const data = await res.json();
    return [data.choices[0].message.content, used];
  } finally {
    clearTimeout(timer);
  }
}

export function getOpenRouterModel(override?: string) {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim() || '';
  if (!apiKey) throw new Error('OPENROUTER_API_KEY is not configured');
  const modelId = resolveOpenRouterModelId(override);
  const client = createOpenAI({
    apiKey,
    baseURL: 'https://openrouter.ai/api/v1',
    headers: {
      'HTTP-Referer':
        process.env.NEXT_PUBLIC_BASE_URL || 'https://www.feint.tv',
      'X-Title': 'BRAWLVERSE (feint.tv)',
    },
  });
  return {
    model: client.chat(modelId),
    provider: `openrouter:${modelId}`,
  };
}

export async function generateOpenRouterJson<T>(
  prompt: string,
  options?: { model?: string; timeoutMs?: number }
): Promise<{ provider: string; data: T }> {
  const { model, provider } = getOpenRouterModel(options?.model);
  const { text } = await aiGenerateText({
    model,
    abortSignal: AbortSignal.timeout(options?.timeoutMs ?? 9000),
    prompt,
  });
  const cleaned = text.replace(/^```json\s*|\s*```$/g, '').trim();
  const data = JSON.parse(cleaned) as T;
  return { provider, data };
}
