/**
 * AI Boxing Referee & Official 3-Judge 10-Point Must Scorecard Engine.
 * Implements the Unified Rules of Boxing (ABC 10-Point Must System):
 * - Clean Punching (45%)
 * - Effective Aggressiveness (20%)
 * - Ring Generalship / Counter Control (15%)
 * - Defense / Perfect Dodges & Blocks (20%)
 * Produces official verdicts: KO, TKO, UD (Unanimous), SD (Split), MD (Majority), DRAW.
 */
import type { RingFighterState, RingMatchState, RingSlot } from './protocol';

export type BoxingVerdictCode = 'KO' | 'TKO' | 'UD' | 'SD' | 'MD' | 'DRAW';

export interface JudgeCard {
  judgeName: string;
  zhJudgeName: string;
  specialty: 'balanced' | 'power' | 'defense';
  scoreA: number;
  scoreB: number;
  winner: RingSlot | 'draw';
}

export interface RefereeScorecard {
  verdict: BoxingVerdictCode;
  winner: RingSlot | 'draw';
  judges: JudgeCard[];
  knockdownsA: number;
  knockdownsB: number;
  warnings: string[];
  zhWarnings: string[];
  summaryEn: string;
  summaryZh: string;
}

function judgeScoreForFighter(
  f: RingFighterState,
  opponentHpLost: number,
  specialty: JudgeCard['specialty']
): number {
  const cleanPunching = f.punchesLanded * 4 + opponentHpLost * 0.6;
  const defense = f.perfectDodges * 9 + f.blocks * 3 + (f.guardTight ? 6 : 0);
  const generalship = f.perfectDodges * 4 + f.stamina * 0.1;

  if (specialty === 'power') {
    return cleanPunching * 0.6 + defense * 0.25 + generalship * 0.15;
  }
  if (specialty === 'defense') {
    return cleanPunching * 0.35 + defense * 0.45 + generalship * 0.2;
  }
  return cleanPunching * 0.45 + defense * 0.35 + generalship * 0.2;
}

/**
 * Evaluates a RingMatchState under the 10-Point Must System with 3 independent AI Judges
 * and generates official referee warnings + verdict (KO / TKO / UD / SD / MD / DRAW).
 */
export function evaluateBoutWithAiReferee(
  match: RingMatchState
): RefereeScorecard {
  const a = match.players.A;
  const b = match.players.B;
  const hpLostA = a.maxHp - a.hp;
  const hpLostB = b.maxHp - b.hp;

  // Estimate knockdowns based on heavy HP damage thresholds
  const knockdownsA = hpLostA >= 80 ? 2 : hpLostA >= 45 ? 1 : 0;
  const knockdownsB = hpLostB >= 80 ? 2 : hpLostB >= 45 ? 1 : 0;

  const warnings: string[] = [];
  const zhWarnings: string[] = [];

  if (!a.guardTight) {
    warnings.push(
      `${a.name}: Referee caution — keep your hands up at all times.`
    );
    zhWarnings.push(`${a.name}：裁判口头提醒——时刻保持高位护头，切勿掉手。`);
  }
  if (!b.guardTight) {
    warnings.push(
      `${b.name}: Referee caution — protect yourself at all times.`
    );
    zhWarnings.push(`${b.name}：裁判口头提醒——随时做好防守保护自己。`);
  }
  if (knockdownsA > 0) {
    warnings.push(
      `${a.name} suffered ${knockdownsA} knockdown(s) (10-8 round impact).`
    );
    zhWarnings.push(
      `${a.name} 遭受 ${knockdownsA} 次重击读秒（触发 10-8 扣分）。`
    );
  }
  if (knockdownsB > 0) {
    warnings.push(
      `${b.name} suffered ${knockdownsB} knockdown(s) (10-8 round impact).`
    );
    zhWarnings.push(
      `${b.name} 遭受 ${knockdownsB} 次重击读秒（触发 10-8 扣分）。`
    );
  }
  if (warnings.length === 0) {
    warnings.push(
      'Clean championship bout — zero fouls issued by the AI Referee.'
    );
    zhWarnings.push('非常干净的技术对抗——AI 裁判全场零犯规扣分。');
  }

  const judgeProfiles: {
    name: string;
    zhName: string;
    specialty: JudgeCard['specialty'];
  }[] = [
    {
      name: 'Judge 1 (Balanced)',
      zhName: '1 号裁判（综合均衡）',
      specialty: 'balanced',
    },
    {
      name: 'Judge 2 (Power)',
      zhName: '2 号裁判（重击有效打击）',
      specialty: 'power',
    },
    {
      name: 'Judge 3 (Defense)',
      zhName: '3 号裁判（防守与闪避艺术）',
      specialty: 'defense',
    },
  ];

  const judges: JudgeCard[] = judgeProfiles.map((jp) => {
    const ptsA =
      judgeScoreForFighter(a, hpLostB, jp.specialty) - knockdownsA * 12;
    const ptsB =
      judgeScoreForFighter(b, hpLostA, jp.specialty) - knockdownsB * 12;
    const diff = ptsA - ptsB;

    let scoreA = 10;
    let scoreB = 10;
    let winner: RingSlot | 'draw' = 'draw';

    if (Math.abs(diff) < 3 && knockdownsA === knockdownsB) {
      scoreA = 10;
      scoreB = 10;
      winner = 'draw';
    } else if (diff >= 0) {
      winner = 'A';
      scoreA = 10;
      scoreB = Math.max(7, 9 - knockdownsB);
    } else {
      winner = 'B';
      scoreB = 10;
      scoreA = Math.max(7, 9 - knockdownsA);
    }

    return {
      judgeName: jp.name,
      zhJudgeName: jp.zhName,
      specialty: jp.specialty,
      scoreA,
      scoreB,
      winner,
    };
  });

  // KO / TKO overrides judges' scorecards
  if (
    match.winReason === 'ko' &&
    (match.winner === 'A' || match.winner === 'B')
  ) {
    const winFighter = match.players[match.winner];
    const isTko = winFighter.punchesLanded >= 6;
    const verdict: BoxingVerdictCode = isTko ? 'TKO' : 'KO';
    return {
      verdict,
      winner: match.winner,
      judges,
      knockdownsA,
      knockdownsB,
      warnings,
      zhWarnings,
      summaryEn: `AI Referee waves it off! ${winFighter.name} wins by ${verdict} (${winFighter.punchesLanded} clean strikes, ${winFighter.perfectDodges} perfect dodges).`,
      summaryZh: `AI 裁判挥手终止比赛！${winFighter.name} 以 ${verdict} 获胜（有效命中 ${winFighter.punchesLanded} 拳，完美闪避 ${winFighter.perfectDodges} 次）。`,
    };
  }

  // Tally 3-judge cards for official UD / SD / MD / DRAW
  const votesA = judges.filter((j) => j.winner === 'A').length;
  const votesB = judges.filter((j) => j.winner === 'B').length;

  let verdict: BoxingVerdictCode = 'DRAW';
  let winner: RingSlot | 'draw' = 'draw';

  if (votesA === 3) {
    verdict = 'UD';
    winner = 'A';
  } else if (votesB === 3) {
    verdict = 'UD';
    winner = 'B';
  } else if (votesA === 2 && votesB === 1) {
    verdict = 'SD';
    winner = 'A';
  } else if (votesB === 2 && votesA === 1) {
    verdict = 'SD';
    winner = 'B';
  } else if (votesA === 2 && votesB === 0) {
    verdict = 'MD';
    winner = 'A';
  } else if (votesB === 2 && votesA === 0) {
    verdict = 'MD';
    winner = 'B';
  }

  const cardText = judges.map((j) => `${j.scoreA}-${j.scoreB}`).join(', ');
  const winnerName = winner === 'A' ? a.name : winner === 'B' ? b.name : 'Draw';

  return {
    verdict,
    winner,
    judges,
    knockdownsA,
    knockdownsB,
    warnings,
    zhWarnings,
    summaryEn:
      winner === 'draw'
        ? `Official Decision: DRAW (${cardText}). Both fighters traded evenly.`
        : `Official Decision: ${winnerName} wins by ${verdict} (${cardText}).`,
    summaryZh:
      winner === 'draw'
        ? `官方裁决：平局（记分卡 ${cardText}），双方势均力敌。`
        : `官方裁决：${winnerName} 以 ${verdict} 判定获胜（记分卡 ${cardText}）。`,
  };
}
