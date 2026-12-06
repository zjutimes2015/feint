import { COACH_LESSONS } from '@/lib/coach/curriculum';
import { BOXING_LEGENDS } from '@/lib/coach/legends';
import { BELT_RANKS } from '@/lib/coach/progression';
import { getBaseUrl } from '@/lib/urls';

export const dynamic = 'force-static';

export function GET() {
  const base = getBaseUrl().replace(/\/$/, '');

  const lessonsBlock = COACH_LESSONS.map(
    (l) => `- Day ${l.day}: ${l.en.title} (${l.zh.title}) — ${l.en.subtitle}`
  ).join('\n');

  const archetypesBlock = BOXING_LEGENDS.map(
    (a) =>
      `- ${a.name} / ${a.zhName} (${a.division === 'women' ? "Women's" : "Men's"} · ${a.eloRating} Elo · ${a.inspiredBy}): ${a.style}`
  ).join('\n');

  const beltsBlock = BELT_RANKS.map(
    (b) => `- ${b.badge} ${b.en} / ${b.zh} (${b.minElo}+ Elo)`
  ).join('\n');

  const body = `# FEINT Boxing Academy (www.feint.tv)

> Browser-based AI Boxing Coach with real-time on-device webcam biomechanics (MediaPipe Pose), 7-day structured curriculum, 8 world-class boxing style archetypes (Men's & Women's), and Mode A 1v1 live reaction-window sparring with an Official 10-Point Must AI Boxing Referee and live spectators.

## Key Pages
- Home (EN): ${base}/en
- Home (ZH): ${base}/zh
- AI Webcam Boxing Coach (EN): ${base}/en/coach
- AI Webcam Boxing Coach (ZH): ${base}/zh/coach
- 1v1 Live Reaction Ring & Spectators (EN): ${base}/en/ring
- 1v1 Live Reaction Ring & Spectators (ZH): ${base}/zh/ring
- Membership & Pricing (Dodo Payments): ${base}/en/tickets
- Sitemap: ${base}/sitemap.xml

## Core Capabilities
1. **Real-Time Webcam Pose Correction (100% On-Device Privacy)**: Uses MediaPipe Pose Landmarker locally in the browser (GPU with automatic CPU fallback) to track High Guard %, Jab/Cross punches, Hip Rotation, Slips, and Ducks without uploading video to any server.
2. **Voice Pad-Man Shadowboxing**: Hands-free bilingual (English / Chinese) combination callouts with beginner/standard/pro tempo and no-webcam fallback.
3. **Mode A 1v1 Live Reaction-Window Ring**: Powered by Cloudflare Durable Objects (WebSocket Hibernation API). Players throw Jab/Cross/Hook/Uppercut strikes that open a live reaction window for opponents to execute Slip, Duck, or Guard blocks. Perfect Dodges trigger a 1.5x Counter Crit window.
4. **Official AI Boxing Referee (10-Point Must System)**: 3 independent AI Judges (Balanced, Power, Defense) score every bout on Clean Punching (45%), Defense (20%), Effective Aggressiveness (20%), and Ring Generalship (15%), issuing KO, TKO, UD, SD, MD, or DRAW verdicts plus referee cautions.
5. **Live Spectator Broadcast**: Rooms support 2 active fighters plus hundreds of concurrent live spectators viewing real-time HP, dodges, and official scorecards.
6. **Elo Promotion Ladder & Permanent Honor Medals**: Official fight record book with Elo rating updates, 7 Belt Ranks, and 6 unlockable Honor Medals.

## 7-Day Structured Boxing Curriculum
${lessonsBlock}

## 8 World-Class Boxing Style Archetypes (6 Men's + 2 Women's)
${archetypesBlock}

## Official Promotion Belt Ladder
${beltsBlock}

## Frequently Asked Questions
- **Does FEINT upload my webcam video?** No. All pose tracking runs 100% locally in your browser via WebAssembly/WebGL MediaPipe Pose.
- **Do I need VR or sensors?** No. Any laptop or phone browser with a standard webcam works; Voice Pad-Man and keyboard controls also work with no camera.
- **How are 1v1 fights judged?** By an Official AI Boxing Referee using the Unified Rules 10-Point Must System with 3 independent AI Judges.
`;

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=86400',
    },
  });
}
