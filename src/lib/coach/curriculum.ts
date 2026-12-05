/**
 * 7-day structured web boxing coach curriculum (EN + ZH).
 * Designed for zero-equipment shadowboxing with Voice Pad-Man callouts
 * and optional MediaPipe Pose real-time form tracking.
 */

export type CoachFocus =
  | 'guard'
  | 'jab'
  | 'cross'
  | 'combo'
  | 'defense'
  | 'hooks'
  | 'shadowboxing';

export interface ComboCallout {
  code: string;
  en: string;
  zh: string;
  targetPunches: number;
  hasDefense?: boolean;
}

export interface CoachLesson {
  id: string;
  day: number;
  focus: CoachFocus;
  difficulty: 'beginner' | 'intermediate';
  durationSec: number;
  targetPunches: number;
  targetSlips: number;
  en: {
    title: string;
    subtitle: string;
    goal: string;
    cues: string[];
  };
  zh: {
    title: string;
    subtitle: string;
    goal: string;
    cues: string[];
  };
  combos: ComboCallout[];
}

export const COACH_LESSONS: CoachLesson[] = [
  {
    id: 'day-1-stance-guard',
    day: 1,
    focus: 'guard',
    difficulty: 'beginner',
    durationSec: 90,
    targetPunches: 20,
    targetSlips: 0,
    en: {
      title: 'Stance & High Guard',
      subtitle: 'Build an unbreakable boxing base and chin protection.',
      goal: 'Keep both fists glued to your cheekbones for 90 seconds while throwing light feeler jabs.',
      cues: [
        'Feet shoulder-width apart, lead foot forward, rear heel slightly lifted.',
        'Tuck your chin down and glue both hands to your cheekbones.',
        'Elbows tucked into your ribs — never flare them out.',
      ],
    },
    zh: {
      title: '基本站架与高位护头',
      subtitle: '打好拳击根基，养成“下巴永远有盾”的肌肉记忆。',
      goal: '坚持 90 秒保持双手贴紧颧骨护头，配合轻快的试探刺拳。',
      cues: [
        '双脚与肩同宽，前脚在前、后脚跟微抬，重心稳在两脚之间。',
        '微收下巴，双拳贴紧颧骨两侧，视线越过指关节看前方。',
        '双肘夹紧肋部，不要外张，出拳后立刻收回原位。',
      ],
    },
    combos: [
      {
        code: 'GUARD',
        en: 'Hands up! Check your guard',
        zh: '双手举高！检查护头',
        targetPunches: 0,
      },
      {
        code: '1',
        en: 'Single Jab — snap back to chin',
        zh: '单发刺拳，立刻收回下巴',
        targetPunches: 1,
      },
      {
        code: '1-1',
        en: 'Double Jab — keep rear hand high',
        zh: '双刺拳，后手贴紧护脸',
        targetPunches: 2,
      },
    ],
  },
  {
    id: 'day-2-jab',
    day: 2,
    focus: 'jab',
    difficulty: 'beginner',
    durationSec: 120,
    targetPunches: 45,
    targetSlips: 0,
    en: {
      title: 'The Jab (Punch #1)',
      subtitle:
        'Master boxing’s most important weapon: speed, range, and snap.',
      goal: 'Throw 45 crisp jabs with full extension and instant snap-back.',
      cues: [
        'Extend straight from the chin — no telegraphing or pulling back first.',
        'Rotate your fist palm-down at impact so your lead shoulder shields your chin.',
        'Snap it back faster than you threw it.',
      ],
    },
    zh: {
      title: '刺拳精讲（1 号拳）',
      subtitle: '掌握拳击最重要的武器：速度、测距与鞭打感。',
      goal: '完成 45 次干脆利落的刺拳，做到直线出击、急速收回。',
      cues: [
        '从下巴直线弹出，出拳前不要拉手蓄力（杜绝预兆动作）。',
        '击打瞬间拳心向下拧转，用前肩自然护住下巴。',
        '收拳速度要比出拳更快，打完立刻回到高位护头。',
      ],
    },
    combos: [
      {
        code: '1',
        en: 'Jab! Snap and return',
        zh: '1 号刺拳！快出快收',
        targetPunches: 1,
      },
      {
        code: '1-1',
        en: 'Double Jab! Pop-pop',
        zh: '双刺拳！连续两下',
        targetPunches: 2,
      },
      {
        code: '1-1-1',
        en: 'Triple Jab! Step forward',
        zh: '三连刺拳！保持节奏',
        targetPunches: 3,
      },
    ],
  },
  {
    id: 'day-3-cross-pivot',
    day: 3,
    focus: 'cross',
    difficulty: 'beginner',
    durationSec: 120,
    targetPunches: 40,
    targetSlips: 0,
    en: {
      title: 'The Cross (Punch #2) & Hip Pivot',
      subtitle:
        'Generate real knockout power from your feet and hips, not just your arm.',
      goal: 'Pivot your rear foot and drive your hip through 40 heavy crosses.',
      cues: [
        'Squash the bug with your rear foot — rotate heel outward as you punch.',
        'Drive your rear hip and shoulder forward in one straight line.',
        'Keep your lead hand glued to your cheek while the cross fires.',
      ],
    },
    zh: {
      title: '后手直拳（2 号拳）与转髋发力',
      subtitle: '告别“甩胳膊”，学会从脚底蹬地、转髋送肩打出穿透力。',
      goal: '配合后脚碾地与转髋动作，完成 40 次高质量后手直拳。',
      cues: [
        '出拳同时后脚前掌蹬地碾转，脚跟向外甩出带动髋部旋转。',
        '力量从地面传到髋部、肩部再沿直线送出，不要前倾失去平衡。',
        '后手打出去时，前手必须死死护在颧骨旁不能掉手。',
      ],
    },
    combos: [
      {
        code: '2',
        en: 'Cross! Pivot your rear hip',
        zh: '2 号直拳！后脚碾地转髋',
        targetPunches: 1,
      },
      {
        code: '1-2',
        en: 'Jab — Cross! Turn the hips',
        zh: '1-2 刺拳接直拳！转髋发力',
        targetPunches: 2,
      },
      {
        code: '2-2',
        en: 'Reset and fire the Cross',
        zh: '稳住重心，连续重直拳',
        targetPunches: 2,
      },
    ],
  },
  {
    id: 'day-4-one-two-combo',
    day: 4,
    focus: 'combo',
    difficulty: 'beginner',
    durationSec: 150,
    targetPunches: 60,
    targetSlips: 0,
    en: {
      title: 'Classic 1-2 Rhythm & Combos',
      subtitle:
        'Chain punches together without dropping your hands between shots.',
      goal: 'Land 60 clean punches across 1-2 and 1-1-2 combinations with tight guard.',
      cues: [
        'As your Jab retracts, your Cross fires — like pistons.',
        'Exhale sharply ("tss-tss!") on every punch to tighten your core.',
        'Pause in guard for half a beat after each combo, never admiring your work.',
      ],
    },
    zh: {
      title: '经典 1-2 连击与节奏控制',
      subtitle: '把单拳串成行云流水的组合，在连击间隙绝不漏防。',
      goal: '完成 60 次有效出拳，熟练掌握 1-2 与 1-1-2 节奏切换。',
      cues: [
        '前手收回的瞬间后手顺势打出，像双活塞一样连贯衔接。',
        '每一拳配合短促呼气，收紧核心提升出拳爆发力。',
        '每组连击打完立刻回到高位护头，不要原地发呆看拳。',
      ],
    },
    combos: [
      {
        code: '1-2',
        en: 'One-Two! Crisp and tight',
        zh: '1-2 连击！干脆利落',
        targetPunches: 2,
      },
      {
        code: '1-1-2',
        en: 'Jab, Jab, Cross!',
        zh: '1-1-2！双刺拳接重直拳',
        targetPunches: 3,
      },
      {
        code: '1-2-1-2',
        en: 'Four straight punches — breathe!',
        zh: '1-2-1-2 四连直拳，注意呼吸',
        targetPunches: 4,
      },
    ],
  },
  {
    id: 'day-5-defense-slips',
    day: 5,
    focus: 'defense',
    difficulty: 'intermediate',
    durationSec: 150,
    targetPunches: 40,
    targetSlips: 15,
    en: {
      title: 'Head Movement: Slip & Duck',
      subtitle:
        'Hit and don’t get hit. Move your head off the centerline after every combo.',
      goal: 'Execute 15 clean slips/ducks paired with immediate counter punches.',
      cues: [
        'Slip by bending your knees and rotating shoulders — never bend at the waist.',
        'Keep your eyes locked forward while slipping left or right.',
        'Counter immediately out of the slip using the coiled hip energy.',
      ],
    },
    zh: {
      title: '头部移动：闪避（Slip）与下潜（Duck）',
      subtitle: '拳击的艺术是“打到对手且不被打到”——每组攻完必动头。',
      goal: '完成 15 次有效闪避/下潜，并在闪避后立刻打出一记反击拳。',
      cues: [
        '闪避靠微屈膝盖与转肩让头部离开中线，切忌低头弯腰。',
        '无论左右闪还是下潜，双眼始终盯紧正前方对手。',
        '借闪避蓄满的髋部扭力，顺势打出 2 号直拳反击。',
      ],
    },
    combos: [
      {
        code: 'SLIP-2',
        en: 'Slip right — counter Cross!',
        zh: '向右闪避，立刻 2 号直拳反击！',
        targetPunches: 1,
        hasDefense: true,
      },
      {
        code: '1-2-SLIP',
        en: 'One-Two, then Slip off the line!',
        zh: '1-2 连击后立刻侧闪离开中线！',
        targetPunches: 2,
        hasDefense: true,
      },
      {
        code: 'DUCK-2',
        en: 'Duck under the hook — fire Cross!',
        zh: '下潜躲勾拳，起身直拳反击！',
        targetPunches: 1,
        hasDefense: true,
      },
    ],
  },
  {
    id: 'day-6-hooks',
    day: 6,
    focus: 'hooks',
    difficulty: 'intermediate',
    durationSec: 150,
    targetPunches: 55,
    targetSlips: 8,
    en: {
      title: 'Lead & Rear Hooks (Punches #3 & #4)',
      subtitle: 'Short-arc power punches driven by core rotation.',
      goal: 'Throw 55 punches blending 1-2-3 combos with tight 90-degree hook elbows.',
      cues: [
        'Keep your elbow bent at 90 degrees and parallel to the floor.',
        'Rotate your lead foot and torso together — stop the punch right past center.',
        'Opposite hand stays locked on your jaw for counter protection.',
      ],
    },
    zh: {
      title: '左右勾拳（3 号与 4 号拳）',
      subtitle: '中近距离最具威力的短弧线重拳，用躯干旋转带动挥击。',
      goal: '完成 55 次出拳，流畅打出 1-2-3 经典三连组合。',
      cues: [
        '出勾拳时大臂与小臂呈 90 度直角，肘部抬平与拳面齐高。',
        '前脚同步碾转带动核心横扫，拳过中线即止不要甩过头。',
        '另一只手全程贴紧下巴，防止被对手迎击。',
      ],
    },
    combos: [
      {
        code: '1-2-3',
        en: 'Jab, Cross, Lead Hook!',
        zh: '1-2-3！刺拳、直拳接前手勾拳',
        targetPunches: 3,
      },
      {
        code: '3-2',
        en: 'Lead Hook — Cross!',
        zh: '3-2！前手勾拳接后手直拳',
        targetPunches: 2,
      },
      {
        code: '1-2-3-SLIP',
        en: 'One-Two-Three, Slip out!',
        zh: '1-2-3 三连击后闪避撤离！',
        targetPunches: 3,
        hasDefense: true,
      },
    ],
  },
  {
    id: 'day-7-freestyle-round',
    day: 7,
    focus: 'shadowboxing',
    difficulty: 'intermediate',
    durationSec: 180,
    targetPunches: 80,
    targetSlips: 15,
    en: {
      title: '3-Minute Pro Shadowboxing Round',
      subtitle:
        'Put everything together in a real championship 3-minute round.',
      goal: 'Survive a full 3-minute round with 80+ punches, 15+ slips, and >80% guard score.',
      cues: [
        'Listen to the Voice Pad-Man and react immediately to every callout.',
        'Mix offense and defense — never throw more than 3 punches without moving your head.',
        'Pace your breathing for the full 3 minutes and finish strong in the final 30 seconds.',
      ],
    },
    zh: {
      title: '3 分钟实战空击回合',
      subtitle: '验收前 6 天全部技术，完成一回合标准职业 3 分钟空击！',
      goal: '打满 3 分钟，达成 80+ 出拳、15+ 闪避，并保持 80% 以上护头分。',
      cues: [
        '听语音靶师口令即时反应，做到听令即打、打完即防。',
        '攻防结合：每次组合拳后务必加一次闪避或下潜。',
        '合理分配体能与呼吸，最后 30 秒全力冲刺输出！',
      ],
    },
    combos: [
      {
        code: '1-2-SLIP-2',
        en: 'One-Two, Slip, Counter Cross!',
        zh: '1-2、闪避、反击直拳！',
        targetPunches: 3,
        hasDefense: true,
      },
      {
        code: '1-1-2-3',
        en: 'Double Jab, Cross, Hook!',
        zh: '双刺拳、直拳、勾拳！',
        targetPunches: 4,
      },
      {
        code: 'DUCK-3-2',
        en: 'Duck, Hook, Cross!',
        zh: '下潜、勾拳、直拳！',
        targetPunches: 2,
        hasDefense: true,
      },
      {
        code: '1-2-3-2',
        en: 'Four-punch flurry — hands up!',
        zh: '1-2-3-2 四连组合，护好下巴！',
        targetPunches: 4,
      },
    ],
  },
];

export function getLessonById(id: string): CoachLesson {
  return COACH_LESSONS.find((l) => l.id === id) ?? COACH_LESSONS[0];
}
