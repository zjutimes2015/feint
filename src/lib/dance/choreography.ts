/**
 * FEINT DANCE MVP — 30-Second Original Chorus Choreography (120 BPM, 100% Copyright-Safe)
 * & 6-Axis Real-Time Pose Scoring Engine (MediaPipe 33 Landmarks).
 */
import type { PoseLandmark } from '@/lib/coach/biomechanics';

export type DanceMoveId =
  | 'hands_up'
  | 'left_wave'
  | 'right_wave'
  | 'cross_chest'
  | 'drop_groove'
  | 'double_reach'
  | 'shoulder_pop'
  | 'victory_pose';

export interface DanceStep {
  id: DanceMoveId;
  startSec: number;
  endSec: number;
  enName: string;
  zhName: string;
  enCue: string;
  zhCue: string;
  accent: string;
}

export const CHORUS_DURATION_SEC = 30;
export const CHORUS_BPM = 120;

export const ORIGINAL_CHORUS_STEPS: DanceStep[] = [
  {
    id: 'hands_up',
    startSec: 0,
    endSec: 4,
    enName: 'SKY RAISE',
    zhName: '双臂高举卡点',
    enCue: 'Raise both wrists above your shoulders on the beat!',
    zhCue: '跟着鼓点双臂高举过肩，打开气场！',
    accent: '#f97316',
  },
  {
    id: 'left_wave',
    startSec: 4,
    endSec: 8,
    enName: 'LEFT SNAP',
    zhName: '左臂律动侧展',
    enCue: 'Extend your left arm wide while keeping right hand near chest.',
    zhCue: '左臂随节拍利落侧展，右手收在胸前卡点。',
    accent: '#38bdf8',
  },
  {
    id: 'right_wave',
    startSec: 8,
    endSec: 12,
    enName: 'RIGHT SNAP',
    zhName: '右臂律动侧展',
    enCue: 'Mirror it — snap your right arm wide on the beat!',
    zhCue: '对称切换！右臂干脆侧展切拍！',
    accent: '#a855f7',
  },
  {
    id: 'cross_chest',
    startSec: 12,
    endSec: 16,
    enName: 'X-CROSS LOCK',
    zhName: '胸前交叉锁拍',
    enCue: 'Bring both wrists together across your chest!',
    zhCue: '双手胸前交叉锁拍，收紧核心！',
    accent: '#f43f5e',
  },
  {
    id: 'drop_groove',
    startSec: 16,
    endSec: 20,
    enName: 'GROOVE DROP',
    zhName: '屈膝律动下沉',
    enCue: 'Bounce your head & shoulders down into the beat!',
    zhCue: '屈膝顺着低音下沉律动，身体跟着晃起来！',
    accent: '#10b981',
  },
  {
    id: 'shoulder_pop',
    startSec: 20,
    endSec: 24,
    enName: 'SHOULDER POP',
    zhName: '左右肩切拍',
    enCue: 'Shift head & shoulders left-right to the rhythm!',
    zhCue: '头肩随鼓点左右利落切拍！',
    accent: '#eab308',
  },
  {
    id: 'double_reach',
    startSec: 24,
    endSec: 28,
    enName: 'CHORUS CLIMAX',
    zhName: '副歌双臂爆发',
    enCue: 'Full energy! Pump both hands high into the climax!',
    zhCue: '副歌高潮！双臂全力冲天释放能量！',
    accent: '#ec4899',
  },
  {
    id: 'victory_pose',
    startSec: 28,
    endSec: 30,
    enName: 'ENDING FAIRY',
    zhName: '终极定格 Pose',
    enCue: 'Hold your sharpest finale pose for the highlight reel!',
    zhCue: '定格你的高光 Ending Pose，锁定 15 秒漫画大片！',
    accent: '#ffcc00',
  },
];

export interface SixAxisScores {
  rhythm: number;
  amplitude: number;
  symmetry: number;
  core: number;
  energy: number;
  flow: number;
  overall: number;
  grade: 'S+' | 'S' | 'A' | 'B' | 'C' | 'D';
}

export interface DanceSessionState {
  frames: number;
  hitFrames: number;
  combo: number;
  bestCombo: number;
  rhythmAcc: number;
  amplitudeAcc: number;
  symmetryAcc: number;
  coreAcc: number;
  energyAcc: number;
  prevLeftX: number | null;
  prevRightX: number | null;
  baselineNoseY: number | null;
}

export function createDanceSessionState(): DanceSessionState {
  return {
    frames: 0,
    hitFrames: 0,
    combo: 0,
    bestCombo: 0,
    rhythmAcc: 0,
    amplitudeAcc: 0,
    symmetryAcc: 0,
    coreAcc: 0,
    energyAcc: 0,
    prevLeftX: null,
    prevRightX: null,
    baselineNoseY: null,
  };
}

export function getStepForElapsedSec(elapsedSec: number): DanceStep {
  for (const step of ORIGINAL_CHORUS_STEPS) {
    if (elapsedSec >= step.startSec && elapsedSec < step.endSec) {
      return step;
    }
  }
  return ORIGINAL_CHORUS_STEPS[ORIGINAL_CHORUS_STEPS.length - 1];
}

/**
 * Evaluates one MediaPipe 33-landmark frame against the current choreography step
 * across all 6 dance axes (Rhythm, Amplitude, Symmetry, Core, Energy, Flow).
 */
export function scoreDanceFrame(
  prev: DanceSessionState,
  landmarks: PoseLandmark[],
  elapsedSec: number
): { state: DanceSessionState; matched: boolean } {
  const nose = landmarks[0];
  const lSh = landmarks[11];
  const rSh = landmarks[12];
  const lWr = landmarks[15];
  const rWr = landmarks[16];

  if (!nose || !lSh || !rSh || !lWr || !rWr) {
    return { state: prev, matched: false };
  }

  const next: DanceSessionState = { ...prev };
  next.frames += 1;

  if (next.baselineNoseY === null) {
    next.baselineNoseY = nose.y;
  } else if (next.frames <= 12) {
    next.baselineNoseY = next.baselineNoseY * 0.85 + nose.y * 0.15;
  }

  const shoulderWidth = Math.max(
    0.08,
    Math.hypot(lSh.x - rSh.x, lSh.y - rSh.y)
  );
  const step = getStepForElapsedSec(elapsedSec);

  const lRaised = lWr.y < lSh.y - 0.04;
  const rRaised = rWr.y < rSh.y - 0.04;
  const lWide = Math.abs(lWr.x - lSh.x) > shoulderWidth * 0.55;
  const rWide = Math.abs(rWr.x - rSh.x) > shoulderWidth * 0.55;
  const handsClose =
    Math.hypot(lWr.x - rWr.x, lWr.y - rWr.y) < shoulderWidth * 0.9;
  const dropped =
    next.baselineNoseY !== null &&
    nose.y - next.baselineNoseY > shoulderWidth * 0.14;
  const shoulderTilt = Math.abs(lSh.y - rSh.y) > shoulderWidth * 0.08;

  let matched = false;
  switch (step.id) {
    case 'hands_up':
    case 'double_reach':
    case 'victory_pose':
      matched = lRaised || rRaised;
      break;
    case 'left_wave':
      matched = lWide || lRaised;
      break;
    case 'right_wave':
      matched = rWide || rRaised;
      break;
    case 'cross_chest':
      matched = handsClose;
      break;
    case 'drop_groove':
      matched = dropped || lRaised || rRaised;
      break;
    case 'shoulder_pop':
      matched = shoulderTilt || lWide || rWide;
      break;
  }

  const vel =
    prev.prevLeftX !== null && prev.prevRightX !== null
      ? Math.abs(lWr.x - prev.prevLeftX) + Math.abs(rWr.x - prev.prevRightX)
      : 0;
  next.prevLeftX = lWr.x;
  next.prevRightX = rWr.x;

  // True motion-onset beat alignment (120 BPM = 2 beats/sec):
  // Stationary pose (low vel & unmatched) gets near-zero rhythm/energy instead of a free floor.
  const beatPhase = (elapsedSec * (CHORUS_BPM / 60)) % 1;
  const distToBeat = Math.min(beatPhase, 1 - beatPhase); // 0 = exact downbeat, 0.5 = off-beat
  const isMoving = vel >= 0.012;
  const rhythmFrame = matched
    ? Math.round((isMoving ? 96 : 78) - distToBeat * 40)
    : isMoving
      ? Math.round(48 - distToBeat * 30)
      : 8;

  const amp = Math.min(
    100,
    Math.round(
      ((Math.hypot(lWr.x - lSh.x, lWr.y - lSh.y) +
        Math.hypot(rWr.x - rSh.x, rWr.y - rSh.y)) /
        (shoulderWidth * 2.2)) *
        100
    )
  );
  // Real symmetry & core alignment (only awarded full credit while actively executing moves)
  const symRaw = Math.max(
    0,
    Math.min(100, Math.round(100 - Math.abs(lWr.y - rWr.y) * 160))
  );
  const coreRaw = Math.max(
    0,
    Math.min(100, Math.round(100 - Math.abs(lSh.y - rSh.y) * 140))
  );
  const activeFactor = matched ? 1 : isMoving ? 0.65 : 0.2;
  const sym = Math.round(symRaw * activeFactor);
  const core = Math.round(coreRaw * activeFactor);
  const energy = Math.max(
    0,
    Math.min(100, Math.round((matched ? 40 : 0) + vel * 950))
  );

  if (matched) {
    next.hitFrames += 1;
    next.combo += 1;
    next.bestCombo = Math.max(next.bestCombo, next.combo);
  } else {
    next.combo = Math.max(0, next.combo - 1);
  }

  next.rhythmAcc += Math.max(0, Math.min(100, rhythmFrame));
  next.amplitudeAcc += matched
    ? amp
    : Math.round(amp * (isMoving ? 0.6 : 0.15));
  next.symmetryAcc += sym;
  next.coreAcc += core;
  next.energyAcc += energy;

  return { state: next, matched };
}

export function computeSixAxisSummary(state: DanceSessionState): SixAxisScores {
  const n = Math.max(1, state.frames);
  const rhythm = Math.min(99, Math.round(state.rhythmAcc / n));
  const amplitude = Math.min(99, Math.round(state.amplitudeAcc / n));
  const symmetry = Math.min(99, Math.round(state.symmetryAcc / n));
  const core = Math.min(99, Math.round(state.coreAcc / n));
  const energy = Math.min(99, Math.round(state.energyAcc / n));
  const flow = Math.min(99, Math.round((state.hitFrames / n) * 100));

  const overall = Math.round(
    rhythm * 0.22 +
      amplitude * 0.18 +
      symmetry * 0.14 +
      core * 0.14 +
      energy * 0.16 +
      flow * 0.16
  );

  let grade: SixAxisScores['grade'] = 'D';
  if (overall >= 93) grade = 'S+';
  else if (overall >= 86) grade = 'S';
  else if (overall >= 76) grade = 'A';
  else if (overall >= 62) grade = 'B';
  else if (overall >= 42) grade = 'C';

  return { rhythm, amplitude, symmetry, core, energy, flow, overall, grade };
}
