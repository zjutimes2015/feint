/**
 * 8 World-Class Boxing Style Archetypes (6 Men's + 2 Women's Styles).
 * Uses 100% original comic-book characters & portraits (zero portrait/publicity rights risk)
 * paired with authentic, real-world championship boxing biomechanics & educational drills.
 */
import type { ComboCallout } from '@/lib/coach/curriculum';

export interface BoxingLegend {
  id: string;
  /** Original legally-safe comic fighter persona */
  name: string;
  zhName: string;
  /** Real-world championship style inspiration (educational attribution) */
  inspiredBy: string;
  zhInspiredBy: string;
  division: 'men' | 'women';
  portrait: string;
  era: string;
  style: string;
  zhStyle: string;
  accentColor: string;
  primaryMetric: 'guard' | 'slip' | 'volume' | 'hip';
  eloRating: number;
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
    name: 'KODIAK · "IRON PEEK"',
    zhName: '黑铁 · 窥视者',
    inspiredBy: 'Mike Tyson · Peek-a-Boo Style',
    zhInspiredBy: '致敬 迈克·泰森 窥视流派',
    division: 'men',
    portrait: '/brawlverse/assets/legends/kodiak-peekaboo.jpg',
    era: 'Heavyweight Power Archetype',
    style: 'Peek-a-Boo Guard & Explosive Inside Power',
    zhStyle: '窥视高位护头（Peek-a-Boo）与近身爆发重拳',
    accentColor: '#ef4444',
    primaryMetric: 'guard',
    eloRating: 1650,
    en: {
      philosophy:
        'Defense IS offense. Slip under the jab, close distance in a heartbeat, and unload short-arc hooks and uppercuts with full hip torque.',
      mechanics: [
        'Peek-a-Boo High Guard: Both gloves glued tightly to cheekbones, elbows tucked to protect the ribs.',
        'Pendulum Bob & Weave: Continuous rhythmic head movement off the centerline before stepping inside.',
        "D'Amato Shift: Stepping diagonally outside the opponent's lead foot to attack from their blind spot.",
        'Body-to-Head Signature (DUCK-3-6): Dig a vicious hook to the liver, then snap the same-side uppercut to the chin.',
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
        '标志击腹接上勾（DUCK-3-6）：重勾拳撕开肋部防线后，同侧极速上勾拳直击下巴。',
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
    name: 'VANGUARD · "IRON WILL"',
    zhName: '铁血 · 重盾',
    inspiredBy: 'Evander Holyfield · Warrior Counter Style',
    zhInspiredBy: '致敬 伊万德·霍利菲尔德 铁血反击流',
    division: 'men',
    portrait: '/brawlverse/assets/legends/vanguard-counter.jpg',
    era: 'Cruiser & Heavyweight Archetype',
    style: 'Warrior Counter-Puncher & Pocket Combinations',
    zhStyle: '稳固抱架扛压与成组反击（1-2-3-2）',
    accentColor: '#f59e0b',
    primaryMetric: 'hip',
    eloRating: 1620,
    en: {
      philosophy:
        'Never concede the pocket. Absorb pressure behind a disciplined high guard and answer every single punch with a crisp 3-to-4 punch combination.',
      mechanics: [
        'Disciplined Shell Guard: Catch incoming shots cleanly on the gloves without backing straight up.',
        'Counter in Bunches: Whenever an opponent throws one punch, immediately fire back GUARD-2-3-2 or 1-2-3-2.',
        'Lead Hook Counter: Time the opponent’s right hand and fire a tight, pivoted left hook over the top.',
        'Championship Conditioning: Maintain consistent hip rotation and punch output from bell to bell.',
      ],
      cameraTip:
        'Focus on sustained volume and full rear-hip rotation on every Cross at the end of your 3-punch counters.',
    },
    zh: {
      philosophy:
        '寸土不让的铁血战士。用严密抱架扛住压迫，对手每打一拳，立刻用 3 到 4 拳的高密度反击组合压回去。',
      mechanics: [
        '稳固抱架扛压：双拳稳护额前与下巴，吸收冲击而不是直线后退丢掉位置。',
        '成组反击哲学：绝不单拳换单拳，接住对手进攻瞬间立刻回敬 GUARD-2-3-2 与 1-2-3-2 四连击。',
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
        en: '4-punch pocket combination!',
        zh: '标志 1-2-3-2 四连击！',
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
    name: 'ZEPHYR · "THE BUTTERFLY"',
    zhName: '蝶影 · 阿利',
    inspiredBy: 'Muhammad Ali · Out-Boxer & Pull-Counter',
    zhInspiredBy: '致敬 穆罕默德·阿里 蝴蝶步流派',
    division: 'men',
    portrait: '/brawlverse/assets/legends/zephyr-butterfly.jpg',
    era: 'Classic Out-Boxer Archetype',
    style: 'Out-Boxer, Speed Jab & Pull Counter',
    zhStyle: '闪电三连刺拳（1-1-1）与后仰反击（SLIP-2）',
    accentColor: '#38bdf8',
    primaryMetric: 'slip',
    eloRating: 1750,
    en: {
      philosophy:
        'Float like a butterfly, sting like a bee. Control distance with a blinding jab, make opponents miss by inches, and punish them with lightning straight rights.',
      mechanics: [
        'Flicking Multi-Jab (1-1-1): Snap rapid jabs from changing heights to blind and disrupt rhythm.',
        'The Pull Counter (SLIP-2): Lean your head just inches back to evade a jab, then explode forward with a straight Cross.',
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
        '闪电三连刺拳（1-1-1）：连续轻快弹出多发刺拳干扰视线、测距并打乱对手节奏。',
        '标志后仰反击（SLIP-2）：头部微微闪离攻击范围几厘米，顺势弹射后手重直拳。',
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
    name: 'AEGIS · "PHILLY SHELL"',
    zhName: '金盾 · 提肩',
    inspiredBy: 'Floyd Mayweather Jr. · Philly Shell Defense',
    zhInspiredBy: '致敬 弗洛伊德·梅威瑟 提肩防守流',
    division: 'men',
    portrait: '/brawlverse/assets/legends/aegis-philly-shell.jpg',
    era: 'Defensive Master Archetype',
    style: 'Philly Shell, Shoulder Roll & Sniper Pull-Counter',
    zhStyle: '提肩防守（Philly Shell）、狙击反击与遏制勾拳',
    accentColor: '#10b981',
    primaryMetric: 'guard',
    eloRating: 1820,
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
    name: 'TYPHOON · "SOUTHPAW STORM"',
    zhName: '狂风 · 南爪',
    inspiredBy: 'Manny Pacquiao · Southpaw Blitz Style',
    zhInspiredBy: '致敬 曼尼·帕奎奥 弹簧步突袭流',
    division: 'men',
    portrait: '/brawlverse/assets/legends/typhoon-southpaw.jpg',
    era: '8-Division Blitz Archetype',
    style: 'Explosive In-and-Out Blitz & High-Volume Angles',
    zhStyle: '弹簧步突袭（1-2-1-2）、五连风暴与 45° 切出',
    accentColor: '#a855f7',
    primaryMetric: 'volume',
    eloRating: 1700,
    en: {
      philosophy:
        'Overwhelm with speed, volume, and unexpected angles. Dart in, unleash a 4-punch storm, and exit off to the side before they can fire back.',
      mechanics: [
        'Explosive Dart-In 1-2: Spring off the rear ball of your foot to cover distance instantly.',
        '4-to-5 Punch Flurries: Chain straights and hooks with relentless hand speed and sharp exhales.',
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
        '高频五连风暴：直拳与勾拳无缝衔接，配合短促呼气打出令人窒息的连击密度。',
        '45 度斜向切出：每组连击结束绝不直线后退，而是侧闪切到对手侧面盲区。',
        '高频假动作定身：用肩部和前手连续虚晃锁住对手抱架，再突然启动突袭。',
      ],
      cameraTip: '拉满出拳总数！每组打出 3–4 拳高密度风暴后立刻配合侧闪。',
    },
    signatureCombos: [
      {
        code: '1-2-1-2',
        en: 'Dart-in blitz — 4 fast straight punches!',
        zh: '弹簧步突袭 — 四连极速直拳风暴！',
        targetPunches: 4,
      },
      {
        code: '1-2-3-SLIP',
        en: 'Dart in 1-2-3, angle out 45°!',
        zh: '突入 1-2-3 连击，45° 斜向侧闪撤离！',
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
    name: 'CIPHER · "ANGLE ZERO"',
    zhName: '鬼步 · 切角',
    inspiredBy: 'Vasiliy Lomachenko · Matrix Footwork',
    zhInspiredBy: '致敬 瓦西里·洛马琴科 矩阵切角流',
    division: 'men',
    portrait: '/brawlverse/assets/legends/cipher-matrix.jpg',
    era: 'High-Tech Footwork Archetype',
    style: 'Matrix Footwork, Probing Guard & 90° Pivots',
    zhStyle: '探手刺拳、90° 洛马切角转体与高低立体打击',
    accentColor: '#06b6d4',
    primaryMetric: 'slip',
    eloRating: 1740,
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
  {
    id: 'magnum-lotus',
    name: 'CRIMSON MULAN · "IRON LOTUS"',
    zhName: '赤焰 · 木兰',
    inspiredBy: 'Zhang Weili · Relentless Pressure & Explosive Striking',
    zhInspiredBy: '致敬 中国冠军 张伟丽 铁血压迫与爆发重击流',
    division: 'women',
    portrait: '/brawlverse/assets/legends/crimson-mulan.jpg',
    era: "Women's Championship Pressure Archetype",
    style: 'Chinese Iron-Pressure, Switching Stance & Explosive Hook-Cross',
    zhStyle: '女子冠军铁血压迫、换架变速与爆发直勾连击',
    accentColor: '#f43f5e',
    primaryMetric: 'hip',
    eloRating: 1720,
    en: {
      philosophy:
        'Relentless forward pressure backed by explosive athleticism. Close the gap with sharp feints, switch angles seamlessly, and punish with thunderous right hands and tight hooks.',
      mechanics: [
        'Explosive Entry Feint: Snap your shoulders forward to trigger a reaction, then crash the pocket with a heavy 1-2.',
        'Full-Hip Power Cross: Drive maximum rotational force through the hips and core for fight-ending straight shots.',
        'Seamless Stance Pressure: Keep constant forward balance so you can fire heavy counters from any angle.',
        'Defensive Grit: Tuck the chin tightly during exchanges and immediately fire a 3-punch counter flurry.',
      ],
      cameraTip:
        'Focus on crisp hip rotation on your Cross and immediate guard return after explosive 3-punch bursts.',
    },
    zh: {
      philosophy:
        '永不停歇的前压气势与顶级爆发力结合。用高频假动作压缩对手空间，精准切入内围，用穿透力极强的直拳与短勾拳摧毁防线。',
      mechanics: [
        '爆发式假动作切入：先用肩部与前手虚晃逼出对手反应，瞬间爆发步切入打出重型 1-2。',
        '满幅转髋重直拳：每一记后手直拳都由蹬地转髋驱动，追求女子轻量级顶级的单拳穿透力。',
        '窒息式持续前压：重心稳健步步紧逼，不给对手喘息和调整距离的空隙。',
        '硬朗换拳反击：对攻中死死收紧下巴护头，吃招或格挡后立刻回敬三连重拳。',
      ],
      cameraTip: '重点打满每次后手直拳的转髋发力，同时保持高节奏压迫下不掉手。',
    },
    signatureCombos: [
      {
        code: '1-2-3',
        en: 'Explosive entry — Jab, Power Cross, Tight Hook!',
        zh: '爆发切入 — 刺拳、重直拳接紧致勾拳！',
        targetPunches: 3,
      },
      {
        code: 'SLIP-2-3-2',
        en: 'Slip pressure — 3-punch championship counter!',
        zh: '侧闪前压 — 三连冠军级重拳反击！',
        targetPunches: 3,
        hasDefense: true,
      },
      {
        code: 'DUCK-3-2',
        en: 'Level-change Duck — Hook, Rear Cross!',
        zh: '下潜变层 — 勾拳接满髋后手直拳！',
        targetPunches: 2,
        hasDefense: true,
      },
    ],
    ringAi: {
      tempoMs: 1920,
      strikes: ['cross', 'hook', 'jab', 'uppercut'],
      dodgeChance: 0.5,
    },
  },
  {
    id: 'emerald-fury',
    name: 'EMERALD KATE · "THE IRISH BLITZ"',
    zhName: '疾风 · 凯特',
    inspiredBy: 'Katie Taylor · Undisputed Rapid-Fire Combinations',
    zhInspiredBy: '致敬 凯蒂·泰勒 女子无争议拳王极速连击流',
    division: 'women',
    portrait: '/brawlverse/assets/legends/emerald-kate.jpg',
    era: "Women's Undisputed Speed Archetype",
    style: 'Rapid-Fire 5-Punch Combinations & Nonstop Footwork',
    zhStyle: '女子极速五连击、零停顿步法与快进快出',
    accentColor: '#eab308',
    primaryMetric: 'volume',
    eloRating: 1690,
    en: {
      philosophy:
        'Outwork and out-speed every opponent. Chain blazing 4-to-5 punch combinations with Olympic-level hand speed, then pivot cleanly out of danger.',
      mechanics: [
        'Olympic Hand Speed: Relax your shoulders between shots so your 1-2-3-2 snaps like a whip.',
        'In-Out-In Double Attack: Land a fast 1-2, hop out half a step to make them miss, and immediately dart back in with 3-2.',
        'Nonstop Combination Flow: Never stop at one punch — every jab opens a 3-punch sequence.',
        'High-Tempo Cardio Discipline: Keep your elbows tight and guard crisp even in the final 30 seconds.',
      ],
      cameraTip:
        'Beat the target punch count with fast, relaxed 4-punch combinations and crisp slips on exit.',
    },
    zh: {
      philosophy:
        '用奥运冠军级的手速和连击密度压垮对手。放松双肩如鞭子般甩出 4–5 拳极速组合，打完立刻轻盈撤步脱离反击范围。',
      mechanics: [
        '奥运级鞭打手速：出拳前保持双肩放松，瞬间加速打出清脆的 1-2-3-2 极速连击。',
        '快进快出二次突袭：先打 1-2 迅速撤半步骗对手挥空，立刻二次切入补上 3-2。',
        '连绵组合意识：绝不只打单拳，每一记刺拳都是三连/四连组合的起手式。',
        '终盘体能纪律：即使在回合最后 30 秒的高速输出中，依然保持双肘收紧、护头不散。',
      ],
      cameraTip:
        '挑战全场最高出拳密度！保持双肩放松，每组 4 连击后立刻侧闪撤离。',
    },
    signatureCombos: [
      {
        code: '1-2-3-2',
        en: 'Blazing 4-punch whip combination!',
        zh: '极速四连鞭打组合（1-2-3-2）！',
        targetPunches: 4,
      },
      {
        code: '1-2-SLIP-3-2',
        en: 'In-out-in — 1-2, Slip, Hook-Cross!',
        zh: '快进快出 — 1-2、侧闪、勾拳接直拳！',
        targetPunches: 4,
        hasDefense: true,
      },
      {
        code: '1-1-2-3',
        en: 'Double Jab blitz into Lead Hook!',
        zh: '双刺拳极速突进接前手勾拳！',
        targetPunches: 4,
      },
    ],
    ringAi: {
      tempoMs: 1800,
      strikes: ['jab', 'cross', 'jab', 'hook'],
      dodgeChance: 0.52,
    },
  },
];

export function getLegendById(id: string): BoxingLegend {
  return BOXING_LEGENDS.find((l) => l.id === id) ?? BOXING_LEGENDS[0];
}
