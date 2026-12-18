import fs from 'node:fs';
import path from 'node:path';

const CUSTOM_VIDEO_DIR = 'videos';

/**
 * List the drop-in landing page MP4s that actually exist in `public/videos`.
 *
 * The landing page ships with optional video slots (see `public/videos/README.md`).
 * Rendering a `<video>` for a file that was never added only produces a 404 and an
 * invisible layer, so components resolve their source against this list instead and
 * fall back to the built-in clips in `public/brawlverse`.
 *
 * Returns paths such as `/videos/hero-reel.mp4`; an empty list means every slot
 * should use its fallback clip.
 */
export function listCustomVideoAssets(): string[] {
  try {
    const dir = path.join(process.cwd(), 'public', CUSTOM_VIDEO_DIR);
    return fs
      .readdirSync(dir)
      .filter((file) => file.endsWith('.mp4'))
      .map((file) => `/${CUSTOM_VIDEO_DIR}/${file}`);
  } catch {
    return [];
  }
}
