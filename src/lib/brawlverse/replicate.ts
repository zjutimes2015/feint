/**
 * Replicate SDK integration for BRAWLVERSE American-comic art generation:
 * - Custom Fan Forge fighter portraits (`black-forest-labs/flux-schnell`)
 * - Post-match KO comic cover posters
 */
import Replicate from 'replicate';

export const DEFAULT_REPLICATE_IMAGE_MODEL = 'black-forest-labs/flux-schnell';

let cachedClient: Replicate | null = null;
let cachedToken = '';

export function replicateConfigured(): boolean {
  return Boolean(process.env.REPLICATE_API_TOKEN?.trim());
}

export function resolveReplicateImageModel(): `${string}/${string}` {
  const configured = process.env.REPLICATE_IMAGE_MODEL?.trim() || '';
  if (configured.includes('/')) {
    return configured as `${string}/${string}`;
  }
  return DEFAULT_REPLICATE_IMAGE_MODEL;
}

export function getReplicateClient(): Replicate {
  const token = process.env.REPLICATE_API_TOKEN?.trim() || '';
  if (!token) throw new Error('REPLICATE_API_TOKEN is not configured');
  if (cachedClient && cachedToken === token) return cachedClient;
  cachedToken = token;
  cachedClient = new Replicate({ auth: token });
  return cachedClient;
}

function cleanText(raw: string, maxLen: number): string {
  return raw
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * Pure American-comic fighter portrait prompt builder.
 */
export function buildFighterPortraitPrompt(input: {
  name: string;
  style?: string;
  traits?: string;
}): string {
  const name = cleanText(input.name, 40) || 'MYSTERY CONTENDER';
  const style = cleanText(input.style || 'aggressive brawler', 60);
  const traits = cleanText(
    input.traits || 'neon boxing gloves, dramatic arena spotlight',
    120
  );
  return [
    `American comic book boxing character portrait of "${name}",`,
    `fighting style: ${style}, visual traits: ${traits}.`,
    'Bold black ink outlines, Jack Kirby and Spider-Verse halftone shading, high contrast dark neon arena background, dramatic rim lighting, no text or watermarks.',
  ].join(' ');
}

/**
 * Pure American-comic KO action cover prompt builder.
 */
export function buildKoPosterPrompt(input: {
  winnerName: string;
  loserName: string;
  winningMove: string;
  roundNo: number;
}): string {
  const winner = cleanText(input.winnerName, 40);
  const loser = cleanText(input.loserName, 40);
  const move = cleanText(input.winningMove || 'uppercut', 30);
  return [
    `Explosive American comic book boxing cover art: champion boxer ${winner} landing a decisive ${move} knockout punch on ${loser} in round ${input.roundNo}.`,
    'Dynamic speed lines, shockwave impact burst, flying sweat droplets, bold black ink, vibrant yellow and crimson comic halftone lighting inside a packed neon boxing arena, no text or captions.',
  ].join(' ');
}

/**
 * Extracts a usable HTTPS image URL from Replicate SDK v1 outputs
 * (FileOutput object with .url(), string, or array of either).
 */
export function extractReplicateImageUrl(output: unknown): string | null {
  const first = Array.isArray(output) ? output[0] : output;
  if (!first) return null;
  if (typeof first === 'string') return first;
  if (typeof first === 'object') {
    const obj = first as { url?: (() => URL | string) | string };
    if (typeof obj.url === 'function') {
      return String(obj.url());
    }
    if (typeof obj.url === 'string') {
      return obj.url;
    }
  }
  return null;
}

export async function generateComicImage(params: {
  prompt: string;
  aspectRatio?: '3:4' | '16:9' | '1:1';
}): Promise<{ model: string; imageUrl: string }> {
  const client = getReplicateClient();
  const model = resolveReplicateImageModel();
  const output = await client.run(model, {
    input: {
      prompt: params.prompt,
      aspect_ratio: params.aspectRatio ?? '3:4',
      num_outputs: 1,
      output_format: 'webp',
    },
  });
  const imageUrl = extractReplicateImageUrl(output);
  if (!imageUrl) {
    throw new Error('Replicate did not return an image URL');
  }
  return { model, imageUrl };
}
