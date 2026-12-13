/**
 * Pure TypeScript Boxing Biomechanics Engine for MediaPipe Pose (33 landmarks).
 * Zero DOM/browser globals so it runs identically in browser requestAnimationFrame
 * and Vitest unit tests.
 */

export interface PoseLandmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export type CoachFeedbackKind =
  | 'guard_drop'
  | 'good_punch'
  | 'hip_rotation'
  | 'good_slip'
  | 'good_duck';

export interface CoachFrameEvent {
  kind: CoachFeedbackKind;
  hand?: 'left' | 'right';
}

export interface BiomechanicsState {
  framesAnalyzed: number;
  guardTightFrames: number;
  guardDropStartMs: number | null;
  lastGuardAlertMs: number;
  guardDrops: number;
  guardTight: boolean;
  punches: number;
  leftPunches: number;
  rightPunches: number;
  hipRotations: number;
  slips: number;
  ducks: number;
  lastLeftPunchMs: number;
  lastRightPunchMs: number;
  lastHeadMoveMs: number;
  leftExtended: boolean;
  rightExtended: boolean;
  baselineNoseX: number | null;
  baselineNoseY: number | null;
  baselineShoulderWidth: number | null;
  baselineHipWidth: number | null;
}

export interface SessionSummary {
  punches: number;
  leftPunches: number;
  rightPunches: number;
  slips: number;
  ducks: number;
  guardDrops: number;
  hipRotations: number;
  guardScore: number;
  grade: 'S' | 'A' | 'B' | 'C';
}

// MediaPipe Pose landmark indices
const NOSE = 0;
const LEFT_SHOULDER = 11;
const RIGHT_SHOULDER = 12;
const LEFT_ELBOW = 13;
const RIGHT_ELBOW = 14;
const LEFT_WRIST = 15;
const RIGHT_WRIST = 16;
const LEFT_HIP = 23;
const RIGHT_HIP = 24;

const GUARD_DROP_HOLD_MS = 600;
const GUARD_ALERT_COOLDOWN_MS = 3500;
const PUNCH_COOLDOWN_MS = 340;
const HEAD_MOVE_COOLDOWN_MS = 700;

export function createBiomechanicsState(): BiomechanicsState {
  return {
    framesAnalyzed: 0,
    guardTightFrames: 0,
    guardDropStartMs: null,
    lastGuardAlertMs: -99999,
    guardDrops: 0,
    guardTight: true,
    punches: 0,
    leftPunches: 0,
    rightPunches: 0,
    hipRotations: 0,
    slips: 0,
    ducks: 0,
    lastLeftPunchMs: -99999,
    lastRightPunchMs: -99999,
    lastHeadMoveMs: -99999,
    leftExtended: false,
    rightExtended: false,
    baselineNoseX: null,
    baselineNoseY: null,
    baselineShoulderWidth: null,
    baselineHipWidth: null,
  };
}

/** Computes the 2D angle (in degrees, 0-180) at vertex B formed by A-B-C. */
export function jointAngleDeg(
  a: PoseLandmark,
  b: PoseLandmark,
  c: PoseLandmark
): number {
  const bax = a.x - b.x;
  const bay = a.y - b.y;
  const bcx = c.x - b.x;
  const bcy = c.y - b.y;
  const magBA = Math.hypot(bax, bay);
  const magBC = Math.hypot(bcx, bcy);
  if (magBA < 1e-5 || magBC < 1e-5) return 0;
  const cos = Math.max(
    -1,
    Math.min(1, (bax * bcx + bay * bcy) / (magBA * magBC))
  );
  return (Math.acos(cos) * 180) / Math.PI;
}

function isVisible(lm: PoseLandmark | undefined): lm is PoseLandmark {
  if (!lm) return false;
  return lm.visibility === undefined || lm.visibility >= 0.22;
}

/**
 * Processes one frame of 33 MediaPipe Pose landmarks and returns the updated
 * immutable state along with any coaching events triggered on this frame.
 */
export function analyzePoseFrame(
  prev: BiomechanicsState,
  landmarks: PoseLandmark[],
  nowMs: number
): { state: BiomechanicsState; events: CoachFrameEvent[] } {
  const nose = landmarks[NOSE];
  const lShoulder = landmarks[LEFT_SHOULDER];
  const rShoulder = landmarks[RIGHT_SHOULDER];
  const lElbow = landmarks[LEFT_ELBOW];
  const rElbow = landmarks[RIGHT_ELBOW];
  const lWrist = landmarks[LEFT_WRIST];
  const rWrist = landmarks[RIGHT_WRIST];
  const lHip = landmarks[LEFT_HIP];
  const rHip = landmarks[RIGHT_HIP];

  // Only require head + shoulders so laptop webcams don't drop frames when one elbow dips low
  if (!isVisible(nose) || !isVisible(lShoulder) || !isVisible(rShoulder)) {
    return { state: prev, events: [] };
  }

  const leftArmVisible = isVisible(lElbow) && isVisible(lWrist);
  const rightArmVisible = isVisible(rElbow) && isVisible(rWrist);
  if (!leftArmVisible && !rightArmVisible) {
    return { state: prev, events: [] };
  }

  const next: BiomechanicsState = { ...prev };
  const events: CoachFrameEvent[] = [];
  next.framesAnalyzed += 1;

  const shoulderWidth = Math.max(
    0.08,
    Math.hypot(lShoulder.x - rShoulder.x, lShoulder.y - rShoulder.y)
  );
  const hipWidth =
    isVisible(lHip) && isVisible(rHip)
      ? Math.hypot(lHip.x - rHip.x, lHip.y - rHip.y)
      : null;

  // Calibrate neutral stance baseline smoothly over initial frames
  if (next.baselineNoseX === null || next.baselineNoseY === null) {
    next.baselineNoseX = nose.x;
    next.baselineNoseY = nose.y;
    next.baselineShoulderWidth = shoulderWidth;
    next.baselineHipWidth = hipWidth;
  } else if (next.framesAnalyzed <= 15) {
    next.baselineNoseX = next.baselineNoseX * 0.8 + nose.x * 0.2;
    next.baselineNoseY = next.baselineNoseY * 0.8 + nose.y * 0.2;
    next.baselineShoulderWidth =
      (next.baselineShoulderWidth ?? shoulderWidth) * 0.8 + shoulderWidth * 0.2;
    if (hipWidth !== null) {
      next.baselineHipWidth =
        (next.baselineHipWidth ?? hipWidth) * 0.8 + hipWidth * 0.2;
    }
  }

  // 1. Punch Detection: supports BOTH 2D side-angle extension AND straight-at-webcam Z-depth thrust
  const leftAngle = leftArmVisible
    ? jointAngleDeg(lShoulder, lElbow, lWrist)
    : 0;
  const rightAngle = rightArmVisible
    ? jointAngleDeg(rShoulder, rElbow, rWrist)
    : 0;
  const leftReach = leftArmVisible
    ? Math.hypot(lWrist.x - lShoulder.x, lWrist.y - lShoulder.y)
    : 0;
  const rightReach = rightArmVisible
    ? Math.hypot(rWrist.x - rShoulder.x, rWrist.y - rShoulder.y)
    : 0;

  const isLeftSidePunch =
    leftArmVisible &&
    leftAngle >= 138 &&
    leftReach >= shoulderWidth * 0.65 &&
    lWrist.y <= lShoulder.y + 0.16;
  const isLeftFrontThrust =
    leftArmVisible &&
    lWrist.z < lShoulder.z - 0.24 &&
    lWrist.y <= lShoulder.y + 0.16;
  const isLeftPunching = isLeftSidePunch || isLeftFrontThrust;

  const isRightSidePunch =
    rightArmVisible &&
    rightAngle >= 138 &&
    rightReach >= shoulderWidth * 0.65 &&
    rWrist.y <= rShoulder.y + 0.16;
  const isRightFrontThrust =
    rightArmVisible &&
    rWrist.z < rShoulder.z - 0.24 &&
    rWrist.y <= rShoulder.y + 0.16;
  const isRightPunching = isRightSidePunch || isRightFrontThrust;

  if (
    isLeftPunching &&
    !prev.leftExtended &&
    nowMs - prev.lastLeftPunchMs >= PUNCH_COOLDOWN_MS
  ) {
    next.punches += 1;
    next.leftPunches += 1;
    next.lastLeftPunchMs = nowMs;
    events.push({ kind: 'good_punch', hand: 'left' });
  }
  next.leftExtended = isLeftPunching;

  if (
    isRightPunching &&
    !prev.rightExtended &&
    nowMs - prev.lastRightPunchMs >= PUNCH_COOLDOWN_MS
  ) {
    next.punches += 1;
    next.rightPunches += 1;
    next.lastRightPunchMs = nowMs;
    events.push({ kind: 'good_punch', hand: 'right' });

    // Check hip pivot on rear cross (hips narrow in 2D projection as torso rotates)
    if (
      hipWidth !== null &&
      next.baselineHipWidth !== null &&
      hipWidth < next.baselineHipWidth * 0.84
    ) {
      next.hipRotations += 1;
      events.push({ kind: 'hip_rotation', hand: 'right' });
    }
  }
  next.rightExtended = isRightPunching;

  // 2. Guard Check: visible hands not currently punching must stay near chin/shoulder height
  const leftLow =
    leftArmVisible && !isLeftPunching && lWrist.y > lShoulder.y + 0.08;
  const rightLow =
    rightArmVisible && !isRightPunching && rWrist.y > rShoulder.y + 0.08;

  if (leftLow || rightLow) {
    next.guardTight = false;
    if (next.guardDropStartMs === null) {
      next.guardDropStartMs = nowMs;
    } else if (
      nowMs - next.guardDropStartMs >= GUARD_DROP_HOLD_MS &&
      nowMs - next.lastGuardAlertMs >= GUARD_ALERT_COOLDOWN_MS
    ) {
      next.guardDrops += 1;
      next.lastGuardAlertMs = nowMs;
      events.push({ kind: 'guard_drop' });
    }
  } else {
    next.guardTight = true;
    next.guardTightFrames += 1;
    next.guardDropStartMs = null;
  }

  // 3. Head Movement (Slip / Duck) relative to calibrated baseline
  const refWidth = next.baselineShoulderWidth ?? shoulderWidth;
  if (
    next.baselineNoseX !== null &&
    next.baselineNoseY !== null &&
    nowMs - prev.lastHeadMoveMs >= HEAD_MOVE_COOLDOWN_MS
  ) {
    const dx = Math.abs(nose.x - next.baselineNoseX);
    const dy = nose.y - next.baselineNoseY;
    if (dy >= refWidth * 0.24) {
      next.ducks += 1;
      next.lastHeadMoveMs = nowMs;
      events.push({ kind: 'good_duck' });
    } else if (dx >= refWidth * 0.28) {
      next.slips += 1;
      next.lastHeadMoveMs = nowMs;
      events.push({ kind: 'good_slip' });
    }
  }

  return { state: next, events };
}

export function computeSessionSummary(
  state: BiomechanicsState,
  targetPunches: number
): SessionSummary {
  const guardScore =
    state.framesAnalyzed > 0
      ? Math.round((state.guardTightFrames / state.framesAnalyzed) * 100)
      : 85;
  const punchRatio =
    targetPunches > 0 ? Math.min(1, state.punches / targetPunches) : 1;
  const composite =
    guardScore * 0.55 + punchRatio * 100 * 0.45 - state.guardDrops * 2;

  let grade: SessionSummary['grade'] = 'C';
  if (composite >= 88) grade = 'S';
  else if (composite >= 74) grade = 'A';
  else if (composite >= 56) grade = 'B';

  return {
    punches: state.punches,
    leftPunches: state.leftPunches,
    rightPunches: state.rightPunches,
    slips: state.slips,
    ducks: state.ducks,
    guardDrops: state.guardDrops,
    hipRotations: state.hipRotations,
    guardScore,
    grade,
  };
}
