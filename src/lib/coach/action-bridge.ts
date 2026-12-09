/**
 * Bridge between the 27-clip Mixamo Action Library (`src/lib/brawlverse/actions.ts`),
 * Pro Boxing Golden Biomechanics Targets, `/coach` combo callouts, and `/ring` live combat.
 */
import { getActionClip } from '@/lib/brawlverse/actions';

export interface GoldenPoseTarget {
  clipId: string;
  code: string;
  enLabel: string;
  zhLabel: string;
  /** Target biomechanical joint-angle benchmark (from Mixamo / pro boxing standards) */
  angleMetricEn: string;
  angleMetricZh: string;
  enCue: string;
  zhCue: string;
  /** Drop-in Mixamo rendered MP4 path (`/actions/<clipId>.mp4`) */
  videoPath: string;
  /** Built-in fallback MP4 already hosted in `public/brawlverse/` */
  fallbackVideoPath: string;
  accent: string;
}

export const GOLDEN_ACTION_TARGETS: Record<string, GoldenPoseTarget> = {
  stance_idle_a: {
    clipId: 'stance_idle_a',
    code: 'STANCE',
    enLabel: 'High Guard Stance',
    zhLabel: '标准高位站架',
    angleMetricEn: 'Elbows 45° · Hands ≥ Chin',
    angleMetricZh: '双肘夹紧 45° · 双拳贴颧骨',
    enCue: 'Chin tucked, weight 50/50 on balls of feet.',
    zhCue: '收紧下巴，重心均匀落在前脚掌。',
    videoPath: '/actions/stance_idle_a.mp4',
    fallbackVideoPath: '/brawlverse/training-sparring.mp4',
    accent: '#94a3b8',
  },
  strike_jab: {
    clipId: 'strike_jab',
    code: '1',
    enLabel: 'Lead Jab',
    zhLabel: '前手刺拳 (1)',
    angleMetricEn: 'Elbow 168°–178° · Rear Guard ≥90%',
    angleMetricZh: '肘展 168°–178° · 后手护头 ≥90%',
    enCue: 'Snap straight from cheekbone and recoil twice as fast.',
    zhCue: '直线弹出即刻抽回颧骨，后手绝不掉落。',
    videoPath: '/actions/strike_jab.mp4',
    fallbackVideoPath: '/brawlverse/training-sparring.mp4',
    accent: '#f59e0b',
  },
  strike_cross: {
    clipId: 'strike_cross',
    code: '2',
    enLabel: 'Rear Cross',
    zhLabel: '后手重直拳 (2)',
    angleMetricEn: 'Hip Pivot 38°–55° · Elbow 170°',
    angleMetricZh: '转髋 38°–55° · 肘展 170°',
    enCue: 'Squish the bug with rear foot, drive hip through target.',
    zhCue: '后脚蹬地碾转，带动髋肩把力量贯入拳面。',
    videoPath: '/actions/strike_cross.mp4',
    fallbackVideoPath: '/brawlverse/training-sparring.mp4',
    accent: '#f97316',
  },
  strike_hook: {
    clipId: 'strike_hook',
    code: '3',
    enLabel: 'Lead Hook',
    zhLabel: '前手平勾拳 (3)',
    angleMetricEn: 'Elbow 85°–100° · Horizontal Arc',
    angleMetricZh: '肘弯 85°–100° · 水平发力弧',
    enCue: 'Lift elbow level with fist and rotate lead hip cleanly.',
    zhCue: '抬肘与拳面齐平，靠躯干短距旋转发力。',
    videoPath: '/actions/strike_hook.mp4',
    fallbackVideoPath: '/brawlverse/training-sparring.mp4',
    accent: '#ef4444',
  },
  strike_hook_b: {
    clipId: 'strike_hook_b',
    code: '4',
    enLabel: 'Rear Hook',
    zhLabel: '后手重勾拳 (4)',
    angleMetricEn: 'Elbow 88°–102° · Rear Pivot 45°',
    angleMetricZh: '肘弯 88°–102° · 后髋旋转 45°',
    enCue: 'Keep lead glove glued to temple while ripping the hook.',
    zhCue: '前手死贴太阳穴护头，后手短弧横扫。',
    videoPath: '/actions/strike_hook_b.mp4',
    fallbackVideoPath: '/brawlverse/training-sparring.mp4',
    accent: '#ef4444',
  },
  strike_uppercut: {
    clipId: 'strike_uppercut',
    code: '5/6',
    enLabel: 'Uppercut',
    zhLabel: '上勾拳 (5/6)',
    angleMetricEn: 'Knee Drive +12% · Palm Facing You',
    angleMetricZh: '蹬腿顶髋 +12% · 掌心朝向自己',
    enCue: 'Dip knees slightly then explode upward through the chin.',
    zhCue: '微屈膝蓄力后蹬地顶髋，由下至上穿透目标。',
    videoPath: '/actions/strike_uppercut.mp4',
    fallbackVideoPath: '/brawlverse/training-sparring.mp4',
    accent: '#ec4899',
  },
  strike_body: {
    clipId: 'strike_body',
    code: 'BODY',
    enLabel: 'Body Shot',
    zhLabel: '重击肋腹',
    angleMetricEn: 'Level Drop 15% · Rib Angle 45°',
    angleMetricZh: '重心下沉 15% · 45° 斜上切肋',
    enCue: 'Drop your level with knees, never bend your back forward.',
    zhCue: '屈膝降重心，切忌弯腰低头去够对手腹部。',
    videoPath: '/actions/strike_body.mp4',
    fallbackVideoPath: '/brawlverse/training-sparring.mp4',
    accent: '#f43f5e',
  },
  defense_block: {
    clipId: 'defense_block',
    code: 'GUARD',
    enLabel: 'Tight High Guard',
    zhLabel: '稳固抱架格挡',
    angleMetricEn: 'Wrists ≥ Nose · Elbows Tight',
    angleMetricZh: '双拳高于鼻梁 · 肘夹护肋',
    enCue: 'Peek through eyebrows, absorb impact with forearms.',
    zhCue: '透过拳缝盯紧对手，用前臂缓冲重击。',
    videoPath: '/actions/defense_block.mp4',
    fallbackVideoPath: '/brawlverse/training-sparring.mp4',
    accent: '#10b981',
  },
  defense_dodge_r: {
    clipId: 'defense_dodge_r',
    code: 'SLIP',
    enLabel: 'Centerline Slip',
    zhLabel: '中线侧闪 (SLIP)',
    angleMetricEn: 'Head Offset ≥15% · Eyes Forward',
    angleMetricZh: '头部偏移 ≥15% · 视线锁敌',
    enCue: 'Rotate shoulder to slip outside the jab — load the counter!',
    zhCue: '拧肩让头脱离中线，顺势蓄力准备反击！',
    videoPath: '/actions/defense_dodge_r.mp4',
    fallbackVideoPath: '/brawlverse/branch-a.mp4',
    accent: '#38bdf8',
  },
  defense_duck: {
    clipId: 'defense_duck',
    code: 'DUCK',
    enLabel: 'Bob & Weave Duck',
    zhLabel: '下潜摇闪 (DUCK)',
    angleMetricEn: 'Vertical Drop 14%–22% · U-Arc',
    angleMetricZh: '垂直下潜 14%–22% · U 型轨迹',
    enCue: 'Bend knees under the hook, keep gloves glued to cheekbones.',
    zhCue: '屈膝钻过勾拳，双拳紧贴颧骨画 U 字起身。',
    videoPath: '/actions/defense_duck.mp4',
    fallbackVideoPath: '/brawlverse/branch-a.mp4',
    accent: '#06b6d4',
  },
  move_circle_r: {
    clipId: 'move_circle_r',
    code: 'PIVOT',
    enLabel: 'Angle Pivot Step',
    zhLabel: '45°/90° 切角移步',
    angleMetricEn: 'Pivot Angle 45°–90° · Stay Balanced',
    angleMetricZh: '切角 45°–90° · 步距保持肩宽',
    enCue: 'Pivot off lead ball of foot to exit into the blind spot.',
    zhCue: '前脚掌为轴拧转切出，绕进对手侧翼盲区。',
    videoPath: '/actions/move_circle_r.mp4',
    fallbackVideoPath: '/brawlverse/branch-a.mp4',
    accent: '#a855f7',
  },
};

const TOKEN_TO_CLIP_ID: Record<string, string> = {
  '1': 'strike_jab',
  JAB: 'strike_jab',
  '2': 'strike_cross',
  CROSS: 'strike_cross',
  '3': 'strike_hook',
  HOOK: 'strike_hook',
  '4': 'strike_hook_b',
  '5': 'strike_uppercut',
  '6': 'strike_uppercut',
  UPPERCUT: 'strike_uppercut',
  BODY: 'strike_body',
  B: 'strike_body',
  SLIP: 'defense_dodge_r',
  ROLL: 'defense_duck',
  DUCK: 'defense_duck',
  GUARD: 'defense_block',
  BLOCK: 'defense_block',
  PIVOT: 'move_circle_r',
  STEP: 'move_circle_r',
  SHIFT: 'move_circle_r',
  STANCE: 'stance_idle_a',
};

/**
 * Parses a boxing combination code (e.g. "DUCK-3-6", "1-2-SLIP-2", "GUARD-2-3-2")
 * into its ordered sequence of Mixamo-backed `GoldenPoseTarget` steps.
 */
export function resolveComboActions(comboCode: string): GoldenPoseTarget[] {
  const tokens = comboCode
    .toUpperCase()
    .split(/[^A-Z0-9]+/)
    .filter(Boolean);

  const steps: GoldenPoseTarget[] = [];
  for (const tok of tokens) {
    const clipId = TOKEN_TO_CLIP_ID[tok];
    if (clipId && GOLDEN_ACTION_TARGETS[clipId]) {
      // Verify alignment with single-source-of-truth ACTION_CLIPS
      const clip = getActionClip(clipId);
      if (clip) {
        steps.push(GOLDEN_ACTION_TARGETS[clipId]);
      }
    }
  }

  return steps.length > 0 ? steps : [GOLDEN_ACTION_TARGETS.stance_idle_a];
}

/**
 * Maps a live `/ring` event (strike / defense / ko / idle) to a canonical Mixamo `clipId`
 * and bilingual action label for real-time stage visuals & spectator HUD.
 */
export function mapRingEventToClipId(
  kind:
    | 'jab'
    | 'cross'
    | 'hook'
    | 'uppercut'
    | 'slip'
    | 'duck'
    | 'guard'
    | 'hit'
    | 'ko'
    | 'victory'
    | 'idle'
): string {
  switch (kind) {
    case 'jab':
      return 'strike_jab';
    case 'cross':
      return 'strike_cross';
    case 'hook':
      return 'strike_hook';
    case 'uppercut':
      return 'strike_uppercut';
    case 'slip':
      return 'defense_dodge_r';
    case 'duck':
      return 'defense_duck';
    case 'guard':
      return 'defense_block';
    case 'hit':
      return 'react_head_hit';
    case 'ko':
      return 'react_ko';
    case 'victory':
      return 'react_victory';
    default:
      return 'stance_idle_a';
  }
}
