import {
  generateOpenRouterJson,
  openrouterConfigured,
} from '@/lib/brawlverse/openrouter';
import {getSession} from '@/lib/server';
import {qAll} from '@/lib/brawlverse/db';
import { verifyTurnstile } from '@/lib/brawlverse/turnstile';
import { COACH_LESSONS, getLessonById } from '@/lib/coach/curriculum';
import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface ReviewPayload {
  lessonId?: string;
  durationSec?: number;
  punches?: number;
  leftPunches?: number;
  rightPunches?: number;
  slips?: number;
  ducks?: number;
  guardDrops?: number;
  hipRotations?: number;
  guardScore?: number;
  grade?: string;
  mode?: 'camera' | 'voice';
  locale?: string;
  turnstile_token?: string;
}

export interface CoachReviewResponse {
  headline: string;
  strengths: string[];
  fixNext: string;
  nextDrill: string;
  source: 'openrouter' | 'rules';
}

function buildRuleBasedReview(
  p: Required<Omit<ReviewPayload, 'turnstile_token'>>,
  isZh: boolean
): CoachReviewResponse {
  const lesson = getLessonById(p.lessonId);
  const title = isZh ? lesson.zh.title : lesson.en.title;
  const strengths: string[] = [];

  if(p.mode==='voice')return {
    headline:isZh?'语音训练小结':'Voice practice recap',
    strengths:[isZh?'已练习 '+p.durationSec+' 秒':'Practiced for '+p.durationSec+' seconds'],
    fixNext:isZh?'手动记录无法评估姿态。':'Manual logs cannot measure form.',
    nextDrill:isZh?lesson.zh.goal:lesson.en.goal,source:'rules'
  };
  if (p.guardScore >= 85) {
    strengths.push(
      isZh
        ? `高位护头非常稳定（护头分 ${p.guardScore}%），下巴保护到位。`
        : `Disciplined high guard (${p.guardScore}% guard score) — your chin stayed protected.`
    );
  }
  if (p.punches >= lesson.targetPunches) {
    strengths.push(
      isZh
        ? `出拳输出达标（共 ${p.punches} 拳，目标 ${lesson.targetPunches} 拳），节奏保持得很好。`
        : `Hit your volume target (${p.punches} punches vs ${lesson.targetPunches} goal) with solid tempo.`
    );
  }
  if (p.slips + p.ducks >= Math.max(3, lesson.targetSlips)) {
    strengths.push(
      isZh
        ? `攻防意识在线，完成了 ${p.slips + p.ducks} 次有效闪避/下潜。`
        : `Great defensive awareness with ${p.slips + p.ducks} clean head-movement evasions.`
    );
  }
  if (p.hipRotations >= 3) {
    strengths.push(
      isZh
        ? `检测到 ${p.hipRotations} 次后手直拳转髋发力，发力链条正在成型。`
        : `Detected ${p.hipRotations} solid hip pivots on your rear cross — real power mechanics.`
    );
  }
  if (strengths.length === 0) {
    strengths.push(
      isZh
        ? `顺利完成了「${title}」训练，建立了完整的回合节奏感。`
        : `Completed "${title}" and built real round rhythm from bell to bell.`
    );
  }

  let fixNext: string;
  if (p.guardDrops >= 3 || p.guardScore < 75) {
    fixNext = isZh
      ? `本场出现 ${p.guardDrops} 次掉手警告：下一轮把注意力放在“打完每一拳立刻贴回颧骨”，宁可慢半拍也不要垂手。`
      : `You had ${p.guardDrops} guard drops: focus next round on snapping every punch straight back to your cheekbones before resetting.`;
  } else if (p.punches < lesson.targetPunches) {
    fixNext = isZh
      ? `出拳密度还可以再提一点（当前 ${p.punches}/${lesson.targetPunches} 拳），听到语音口令后第一时间起手，不要犹豫。`
      : `Increase your punch volume (${p.punches}/${lesson.targetPunches} target) — fire on the first syllable of each callout.`;
  } else if (lesson.targetSlips > 0 && p.slips + p.ducks < lesson.targetSlips) {
    fixNext = isZh
      ? `连击结束后记得立刻加一次侧闪或下潜，不要打完停在中线上。`
      : `Exit off the centerline after every combination — add a crisp slip or duck before resetting.`;
  } else {
    fixNext = isZh
      ? `尝试在下一轮把语音靶师速度调高一档，并保持每次直拳都配合后脚碾地转髋。`
      : `Step up the Voice Pad-Man pace one notch next round while keeping full hip rotation on every Cross.`;
  }

  const nextDay = Math.min(7, lesson.day + 1);
  const nextLesson = lesson.day < 7 ? COACH_LESSONS[nextDay-1] : lesson;
  const nextTitle = isZh ? nextLesson.zh.title : nextLesson.en.title;

  return {
    headline: isZh
      ? `评级 ${p.grade} ·「${title}」训练复盘`
      : `Grade ${p.grade} · "${title}" Coach Recap`,
    strengths,
    fixNext,
    nextDrill: isZh
      ? lesson.day < 7
        ? `建议推进至 Day ${nextDay}：${nextTitle}`
        : '可以开启 3 分钟自由空击高节奏模式，或去 1v1 擂台检验读招反应！'
      : lesson.day < 7
        ? `Ready for Day ${nextDay}: ${nextTitle}`
        : 'Run a Pro-pace 3-minute shadowboxing round or test your reads in the 1v1 Arena!',
    source: 'rules',
  };
}

export async function POST(req: Request) {
  let raw: ReviewPayload = {};
  try {
    raw = (await req.json()) as ReviewPayload;
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 });
  }

  const clientIp =
    req.headers.get('cf-connecting-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    '';
  const humanOk = await verifyTurnstile(raw.turnstile_token || '', clientIp);
  if (!humanOk) {
    return NextResponse.json(
      { error: 'Cloudflare Turnstile verification failed' },
      { status: 403 }
    );
  }

  const payload: Required<Omit<ReviewPayload, 'turnstile_token'>> = {
    lessonId: String(raw.lessonId || 'day-1-stance-guard'),
    durationSec: Math.max(1, Math.min(1800, Number(raw.durationSec) || 60)),
    punches: Math.max(0, Math.min(2000, Number(raw.punches) || 0)),
    leftPunches: Math.max(0, Math.min(2000, Number(raw.leftPunches) || 0)),
    rightPunches: Math.max(0, Math.min(2000, Number(raw.rightPunches) || 0)),
    slips: Math.max(0, Math.min(500, Number(raw.slips) || 0)),
    ducks: Math.max(0, Math.min(500, Number(raw.ducks) || 0)),
    guardDrops: Math.max(0, Math.min(500, Number(raw.guardDrops) || 0)),
    hipRotations: Math.max(0, Math.min(500, Number(raw.hipRotations) || 0)),
    guardScore: Math.max(0, Math.min(100, Number(raw.guardScore) || 0)),
    grade: String(raw.grade || 'B').slice(0, 2),
    mode: raw.mode === 'camera' ? 'camera' : 'voice',
    locale: raw.locale === 'zh' ? 'zh' : 'en',
  };

  const isZh = payload.locale === 'zh';
  const fallback = buildRuleBasedReview(payload, isZh);

  const rules = (reason: string) => {
    console.warn('[coach/review] rules', reason);
    return NextResponse.json(fallback, { headers: {
      'Cache-Control': 'no-store', 'X-Review-Status': reason,
    } });
  };
  if (!openrouterConfigured()) return rules('not-configured');

  try {
    const lesson = getLessonById(payload.lessonId);
    let history='No longitudinal data. Do not claim improvement.';
    try{
      const uid=(await getSession())?.user.id;
      if(uid){
        const rows=await qAll("SELECT day,seconds,punches,guard FROM gym_rounds WHERE uid=$1 AND logged>now()-interval '28 days' AND logged<now()-interval '1 minute' ORDER BY logged DESC LIMIT 16",[uid]);
        if(rows.length)history=JSON.stringify(rows);
      }
    }catch{ /* First round can precede log initialization. */ }
    const prompt = `You are a sharp, encouraging real-world boxing coach reviewing a student's shadowboxing session.
Language: ${isZh ? 'Simplified Chinese (简体中文)' : 'English'}.
Lesson: Day ${lesson.day} - ${isZh ? lesson.zh.title : lesson.en.title}
Mode: ${payload.mode === 'camera' ? 'Webcam AI Pose Tracking' : 'Voice Pad-Man Shadowboxing'}
Never infer movement quality from manual counts. For voice mode, use only elapsed time and manually logged punches. Provide a practice cue, not a diagnosis.
Stats: Duration ${payload.durationSec}s, Punches ${payload.punches} (L:${payload.leftPunches} R:${payload.rightPunches}, target ${lesson.targetPunches}), Slips ${payload.slips}, Ducks ${payload.ducks}, Guard Score ${payload.guardScore}%, Guard Drops ${payload.guardDrops}, Hip Rotations ${payload.hipRotations}, Grade ${payload.grade}.

Prior 28 days (newest first, null guard means no pose measurement): ${history}
Compare only similar lessons and modes. In nextDrill give one measurable practice target for the next week. Never invent measured guard quality.
Return ONLY valid JSON with keys:
{
  "headline": "short punchy 1-line summary",
  "strengths": ["1-2 concrete positives based on their numbers"],
  "fixNext": "1 specific actionable biomechanics correction for the next round",
  "nextDrill": "1 short recommendation for the next session"
}`;

    const { data } = await generateOpenRouterJson<
      Omit<CoachReviewResponse, 'source'>
    >(prompt, { timeoutMs: 10500 });

    if (
      data &&
      typeof data.headline === 'string' && data.headline.trim() &&
      Array.isArray(data.strengths) && data.strengths.length > 0 && data.strengths.every(s=>typeof s==='string' && s.trim()) &&
      typeof data.nextDrill==='string' &&
      typeof data.fixNext === 'string' && data.fixNext.trim()
    ) {
      return NextResponse.json({
        headline: data.headline,
        strengths: data.strengths.slice(0, 3),
        fixNext: data.fixNext,
        nextDrill: data.nextDrill.trim() || fallback.nextDrill,
        source: 'openrouter',
      } satisfies CoachReviewResponse);
    }
  } catch (error) {
    if (error instanceof SyntaxError) return rules('invalid-json');
    if (error instanceof Error && /timeout|abort/i.test(error.name)) return rules('timeout');
    const status = (error as { statusCode?: number } | null)?.statusCode;
    return rules(typeof status === 'number' && Number.isInteger(status) && status >= 400 && status <= 599
      ? 'provider-' + status : 'request-failed');
  }
  return rules('invalid-shape');
}
