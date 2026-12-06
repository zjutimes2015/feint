/**
 * World's Greatest Boxers Technical Library (6 Legendary Champions).
 * Real-world biomechanics, defensive systems, footwork principles, and signature drills
 * integrated into both the AI Boxing Coach (/coach) and Live Reaction Ring (/ring).
 */
import type { ComboCallout } from '@/lib/coach/curriculum';

export interface BoxingLegend {
  id: string;
  name: string;
  zhName: string;
  nickname: string;
  zhNickname: string;
  era: string;
  style: string;
  zhStyle: string;
  accentColor: string;
  primaryMetric: 'guard' | 'slip' | 'volume' | 'hip';
  en: {
    philosophy: string;
    mechanics: string[];
    cameraTip: string;
  };
  zh: {
    philosophy: string;
    mechanics: string[];
    cameraTip: string;
  };
  signatureCombos: ComboCallout[];
  ringAi: {
    tempoMs: number;
    strikes: ('jab' | 'cross' | 'hook' | 'uppercut')[];
    dodgeChance: number;
  };
}

export const BOXING_LEGENDS: BoxingLegend[] = [
  {
    id: 'mike-tyson',
    name: 'Mike Tyson',
    zhName: '迈克·泰森',
    nickname: 'Iron Mike',
    zhNickname: '铁人迈克',
    era: '1985–2005 · Heavyweight',
    style: 'Peek-a-Boo & Explosive Inside Power',
    zhStyle: '窥视风格（Peek-a-Boo）与近身爆发重拳',
    accentColor: '#ef4444',
    primaryMetric: 'guard',
    en: {
      philosophy:
        'Defense IS offense. Slip under the jab, close distance in a heartbeat, and unload short-arc hooks and uppercuts with full hip torque.',
      mechanics: [
        'Peek-a-Boo High Guard: Both gloves glued tightly to cheekbones, elbows tucked to protect the ribs.',
        'Pendulum Bob & Weave: Continuous rhythmic head movement off the centerline before stepping inside.',
        "D'Amato Shift: Stepping diagonally outside the opponent's lead foot to attack from their blind spot.",
        'Body-to-Head Signature (6-3 / 3-6): Dig a vicious hook to the liver, then snap the same-side uppercut to the chin.',
      ],
      cameraTip:
        'Keep your guard score above 90% and pair every duck/slip with an immediate heavy hook or uppercut.',
    },
    zh: {
      philosophy:
        '防守即进攻。贴紧护头钻过对手刺拳，瞬间切入中近距离，用极短发力距离的勾拳与上勾拳终结对手。',
      mechanics: [
        '窥视高位护头（Peek-a-Boo）：双拳紧贴颧骨、双肘夹紧护肋，绝不漏出下巴。',
        '钟摆式摇闪（Bob & Weave）：出拳前后头部持续左右下潜画 U 形轨迹，让对手抓不住中线。',
        '达马托移步（D’Amato Shift）：斜向切步绕到对手前脚外侧盲区，瞬间形成侧翼重击角度。',
        '标志击腹接上勾：重勾拳撕开肋部防线后，同侧极速上勾拳直击下巴。',
      ],
      cameraTip:
        '摄像头模式下重点把护头分保持在 90% 以上，每次下潜（Duck）后立刻打出重拳反击。',
    },
    signatureCombos: [
      {
        code: 'DUCK-3-6',
        en: 'Weave under — Body Hook, Rear Uppercut!',
        zh: '下潜摇闪 — 击腹勾拳接后手上勾拳！',
        targetPunches: 2,
        hasDefense: true,
      },
      {
        code: 'SLIP-2-3',
        en: 'Slip inside — Cross, Lead Hook!',
        zh: '侧闪切入 — 重直拳接前手勾拳！',
        targetPunches: 2,
        hasDefense: true,
      },
      {
        code: 'DUCK-3-2-3',
        en: 'Peek-a-Boo flurry — Hook, Cross, Hook!',
        zh: '窥视爆发三连 — 勾拳、直拳、勾拳！',
        targetPunches: 3,
        hasDefense: true,
      },
    ],
    ringAi: {
      tempoMs: 2100,
      strikes: ['hook', 'uppercut', 'cross', 'hook'],
      dodgeChance: 0.45,
    },
  },
  {
    id: 'evander-holyfield',
    name: 'Evander Holyfield',
    zhName: '伊万德·霍利菲尔德',
    nickname: 'The Real Deal',
    zhNickname: '真正的高手',
    era: '1984–2011 · Cruiserweight & Heavyweight',
    style: 'Warrior Counter-Puncher & Pocket Combinations',
    zhStyle: '铁血反击型与中近距多拳连击',
    accentColor: '#f59e0b',
    primaryMetric: 'hip',
    en: {
      philosophy:
        'Never concede the pocket. Absorb pressure behind a disciplined high guard and answer every single punch with a crisp 3-to-4 punch combination.',
      mechanics: [
        'Disciplined Shell Guard: Catch incoming shots cleanly on the gloves without backing straight up.',
        'Counter in Bunches: Whenever an opponent throws one punch, immediately fire back 1-2-3-2.',
        'Lead Hook Counter: Time the opponent’s right hand and fire a tight, pivoted left hook over the top.',
        'Championship Conditioning: Maintain consistent hip rotation and punch output from Round 1 to Round 12.',
      ],
      cameraTip:
        'Focus on sustained volume and full rear-hip rotation on every Cross at the end of your 3-punch counters.',
    },
    zh: {
      philosophy:
        '寸土不让的铁血战士。用严密抱架扛住压迫，对手每打一拳，立刻用 3 到 4 拳的高密度反击组合压回去。',
      mechanics: [
        '稳固抱架扛压：双拳稳护额前与下巴，吸收冲击而不是直线后退丢掉位置。',
        '成组反击哲学：绝不单拳换单拳，接住对手进攻瞬间立刻回敬 1-2-3-2 连击。',
        '前手平勾反击：抓住对手出后手直拳的瞬间，转髋送出一记极紧的前手勾拳。',
        '冠军级体能分配：从第 1 秒到最后 1 秒保持稳定转髋发力，不因疲劳变形。',
      ],
      cameraTip:
        '重点关注持续输出节奏与每次 2 号直拳的转髋发力，保持攻防转换零停顿。',
    },
    signatureCombos: [
      {
        code: 'GUARD-2-3-2',
        en: 'Catch it — fire Cross, Hook, Cross!',
        zh: '抱架接拳 — 立刻直拳、勾拳、直拳反击！',
        targetPunches: 3,
        hasDefense: true,
      },
      {
        code: '1-2-3-2',
        en: 'Holyfield 4-punch pocket combination!',
        zh: '霍利菲尔德标志 1-2-3-2 四连击！',
        targetPunches: 4,
      },
      {
        code: 'SLIP-3-2',
        en: 'Slip outside — Lead Hook, Rear Cross!',
        zh: '外侧闪避 — 前手勾拳接后手重直拳！',
        targetPunches: 2,
        hasDefense: true,
      },
    ],
    ringAi: {
      tempoMs: 2250,
      strikes: ['jab', 'cross', 'hook', 'cross'],
      dodgeChance: 0.42,
    },
  },
  {
    id: 'muhammad-ali',
    name: 'Muhammad Ali',
    zhName: '穆罕默德·阿里',
    nickname: 'The Greatest',
    zhNickname: '最伟大之人',
    era: '1960–1981 · Heavyweight',
    style: 'Out-Boxer, Speed Jab & Pull Counter',
    zhStyle: '蝴蝶步外围游走、闪电刺拳与后仰反击',
    accentColor: '#38bdf8',
    primaryMetric: 'slip',
    en: {
      philosophy:
        'Float like a butterfly, sting like a bee. Control distance with a blinding jab, make opponents miss by inches, and punish them with lightning straight rights.',
      mechanics: [
        'Flicking Multi-Jab (1-1-1): Snap rapid jabs from changing heights to blind and disrupt rhythm.',
        'The Pull Counter: Lean your head just 3 inches back to evade a jab, then explode forward with a straight Cross.',
        'Constant Lateral Circling: Never stand flat-footed in front of a power puncher; circle away from their power hand.',
        'Double-Beat Timing: Disrupt predictable 1-2 rhythm by pausing half a beat before firing the Cross.',
      ],
      cameraTip:
        'Maximize your Slip count and fast Left Jab volume — keep your head constantly moving off center.',
    },
    zh: {
      philosophy:
        '像蝴蝶一样飞舞，像蜜蜂一样蛰刺。用快到看不清的连环刺拳掌控距离，以毫厘之差让对手挥空，再用闪电直拳惩罚。',
      mechanics: [
        '闪电连环刺拳（1-1-1）：连续轻快弹出多发刺拳干扰视线、测距并打乱对手节奏。',
        '标志后仰反击（Pull Counter）：头部微微闪离攻击范围几厘米，顺势弹射后手重直拳。',
        '持续横向游走：绝不站在重炮手正前方硬拼，始终向远离对手重手的方向移动。',
        '变速节奏控制：在连续快拳中突然插入半拍停顿，骗出对手防守空档再重击。',
      ],
      cameraTip:
        '重点刷高刺拳频率与侧闪（Slip）次数，保持轻快节奏与高频头部移动。',
    },
    signatureCombos: [
      {
        code: '1-1-1',
        en: 'Triple lightning Jab — stay on your toes!',
        zh: '三连闪电刺拳 — 保持轻快节奏！',
        targetPunches: 3,
      },
      {
        code: 'SLIP-2',
        en: 'Pull & Slip — fire the straight Right!',
        zh: '闪避拉距 — 闪电后手直拳反击！',
        targetPunches: 1,
        hasDefense: true,
      },
      {
        code: '1-2-1-SLIP',
        en: 'Jab, Cross, Jab — circle off the line!',
        zh: '刺拳、直拳、刺拳 — 立刻侧闪撤离！',
        targetPunches: 3,
        hasDefense: true,
      },
    ],
    ringAi: {
      tempoMs: 1950,
      strikes: ['jab', 'jab', 'cross', 'jab'],
      dodgeChance: 0.55,
    },
  },
  {
    id: 'floyd-mayweather',
    name: 'Floyd Mayweather Jr.',
    zhName: '弗洛伊德·梅威瑟',
    nickname: 'Money / Pretty Boy',
    zhNickname: '不败防守大师',
    era: '1996–2017 · 5-Division Champion',
    style: 'Philly Shell, Shoulder Roll & Sniper Pull-Counter',
    zhStyle: '提肩防守（Philly Shell）与精准狙击反击',
    accentColor: '#10b981',
    primaryMetric: 'guard',
    en: {
      philosophy:
        'Hit and do not get hit. Read your opponent’s patterns in the first minute, neutralize their best punch, and snipe them with 100% precision.',
      mechanics: [
        'Shoulder Roll Defense: Tuck your chin behind your raised lead shoulder to deflect straight crosses effortlessly.',
        'Sniper Pull-Counter: Bait the opponent’s jab, slip back out of range, and fire a razor-sharp Cross right down the pipe.',
        'Check Hook: Pivot off the centerline while throwing a short lead hook as an aggressive opponent rushes in.',
        'Zero Wasted Motion: Every punch is crisp, straight, and immediately returns to defensive position.',
      ],
      cameraTip:
        'Aim for a 95%+ Guard Score with zero Guard Drops — precision beats wild volume.',
    },
    zh: {
      philosophy:
        '打到对手且绝不被打到。先读透对手习惯，封死对方杀招，再用极高命中率的精准单拳与反击掌控全场。',
      mechanics: [
        '提肩防守（Philly Shell）：前肩微耸护住下巴，配合身体微转泄掉对手后手直拳。',
        '狙击后仰反击：故意露出微小破绽引诱对手出刺拳，闪开瞬间一记重直拳穿中线。',
        '遏制勾拳（Check Hook）：对手猛冲进来时，边向侧面撤步转体边打出一记短促前手勾拳。',
        '零多余动作：绝不盲目挥空，每一拳打完瞬间回到最稳固的防守架势。',
      ],
      cameraTip:
        '挑战 95% 以上护头分与 0 次掉手警告——以防守艺术和精准反击取胜。',
    },
    signatureCombos: [
      {
        code: 'SLIP-2',
        en: 'Bait, Pull, Sniper Cross!',
        zh: '引诱、侧闪、狙击后手直拳！',
        targetPunches: 1,
        hasDefense: true,
      },
      {
        code: '1-2-DUCK',
        en: 'Sharp One-Two — drop below the counter!',
        zh: '精准 1-2 后立刻下潜躲避反击！',
        targetPunches: 2,
        hasDefense: true,
      },
      {
        code: 'GUARD-3-2',
        en: 'Roll the shot — Check Hook, Cross!',
        zh: '防住来拳 — 遏制勾拳接直拳！',
        targetPunches: 2,
        hasDefense: true,
      },
    ],
    ringAi: {
      tempoMs: 2300,
      strikes: ['jab', 'cross', 'hook', 'cross'],
      dodgeChance: 0.62,
    },
  },
  {
    id: 'manny-pacquiao',
    name: 'Manny Pacquiao',
    zhName: '曼尼·帕奎奥',
    nickname: 'PacMan',
    zhNickname: '亚洲驱逐舰',
    era: '1995–2021 · 8-Division Champion',
    style: 'Explosive In-and-Out Blitz & High-Volume Angles',
    zhStyle: '爆发式进退突袭与高频多角度连击',
    accentColor: '#a855f7',
    primaryMetric: 'volume',
    en: {
      philosophy:
        'Overwhelm with speed, volume, and unexpected angles. Dart in, unleash a 4-punch storm, and exit off to the side before they can fire back.',
      mechanics: [
        'Explosive Dart-In 1-2: Spring off the rear ball of your foot to cover distance instantly.',
        '4-to-6 Punch Flurries: Chain straights and hooks with relentless hand speed and sharp exhales.',
        'Outside Angle Exit: Never exit straight backward — slip and step off at a 45° angle after every combo.',
        'Feint to Freeze: Double-feint with your lead hand and shoulders to freeze their guard before blitzing.',
      ],
      cameraTip:
        'Push your punch count past target with nonstop 3-4 punch flurries followed by immediate slips.',
    },
    zh: {
      philosophy:
        '用速度、密度和意想不到的角度淹没对手。闪电切入倾泻四连重拳，在对手还没来得及反击前已经斜向撤出。',
      mechanics: [
        '爆发式弹簧步 1-2：前脚掌蹬地瞬间跨步拉近距离，让对手来不及反应。',
        '4–6 拳高频风暴：直拳与勾拳无缝衔接，配合短促呼气打出令人窒息的连击密度。',
        '45 度斜向撤离：每组连击结束绝不直线后退，而是侧闪切到对手侧面盲区。',
        '高频假动作定身：用肩部和前手连续虚晃锁住对手抱架，再突然启动突袭。',
      ],
      cameraTip: '拉满出拳总数！每组打出 3–4 拳高密度风暴后立刻配合侧闪。',
    },
    signatureCombos: [
      {
        code: '1-2-1-2',
        en: 'PacMan blitz — 4 fast straight punches!',
        zh: '帕奎奥突袭 — 四连极速直拳风暴！',
        targetPunches: 4,
      },
      {
        code: '1-2-3-SLIP',
        en: 'Dart in 1-2-3, angle out!',
        zh: '突入 1-2-3 连击，斜向侧闪撤离！',
        targetPunches: 3,
        hasDefense: true,
      },
      {
        code: '1-1-2-3-2',
        en: '5-punch championship flurry!',
        zh: '五连冠军级火力压制！',
        targetPunches: 5,
      },
    ],
    ringAi: {
      tempoMs: 1850,
      strikes: ['jab', 'cross', 'hook', 'cross'],
      dodgeChance: 0.48,
    },
  },
  {
    id: 'vasiliy-lomachenko',
    name: 'Vasiliy Lomachenko',
    zhName: '瓦西里·洛马琴科',
    nickname: 'Hi-Tech / The Matrix',
    zhNickname: '黑客帝国',
    era: '2013–Present · 3-Division Champion',
    style: 'Matrix Footwork, Probing Guard & 90° Pivots',
    zhStyle: '矩阵步法、探手遮挡与 90 度转体切角',
    accentColor: '#06b6d4',
    primaryMetric: 'slip',
    en: {
      philosophy:
        'Download the opponent’s rhythm, erase their vision with probing jabs, pivot 90 degrees to their side, and attack from angles they cannot defend.',
      mechanics: [
        'Probing / Pawing Jab: Tap and blind the opponent’s high guard to hide your real power shot.',
        'The Loma Step (90° Pivot): Slip outside their lead hand and pivot sharply around them to their flank.',
        'High-Low Level Changes: Alternate crisp head shots with body hooks to force their guard apart.',
        'Rhythm Overload: Mix light 30% touch punches with sudden 100% power shots to scramble their timing.',
      ],
      cameraTip:
        'Combine frequent Slips and Ducks with high-tempo combinations to simulate Matrix angle changes.',
    },
    zh: {
      philosophy:
        '“下载”对手的出拳习惯，用轻探刺拳遮蔽视线，90 度转体绕到侧翼盲区打出对手根本看不见的组合拳。',
      mechanics: [
        '探手干扰刺拳：用轻快刺拳轻点对手护手遮挡视线，掩护真正发力的后手重击。',
        '洛马步（90° 切角转体）：侧闪到对手前手外侧后迅速转髋切步，直接站到对手侧面。',
        '高低立体打击：头部轻拳与腹部勾拳交替切换，强迫对手抱架上下失位。',
        '轻重变速过载：用 3 成力的快速点拳打乱对手防守节奏，突然穿插 10 成力重拳。',
      ],
      cameraTip:
        '交替做出侧闪（Slip）与下潜（Duck），在变向瞬间无缝衔接 3 连击。',
    },
    signatureCombos: [
      {
        code: '1-SLIP-2-3',
        en: 'Probe Jab, pivot Slip — Cross, Hook!',
        zh: '探手刺拳、侧闪切角 — 直拳接勾拳！',
        targetPunches: 3,
        hasDefense: true,
      },
      {
        code: '1-2-DUCK-3',
        en: 'High 1-2, drop level — fire Hook!',
        zh: '高位 1-2 后下潜变层 — 勾拳突袭！',
        targetPunches: 3,
        hasDefense: true,
      },
      {
        code: 'SLIP-1-2-SLIP-2',
        en: 'Matrix angle drill — Slip, 1-2, Slip, Cross!',
        zh: '黑客帝国切角 — 闪避、1-2、再闪、直拳！',
        targetPunches: 3,
        hasDefense: true,
      },
    ],
    ringAi: {
      tempoMs: 2000,
      strikes: ['jab', 'hook', 'cross', 'uppercut'],
      dodgeChance: 0.58,
    },
  },
];

export function getLegendById(id: string): BoxingLegend {
  return BOXING_LEGENDS.find((l) => l.id === id) ?? BOXING_LEGENDS[0];
}
