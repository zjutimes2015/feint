import {
  analyzePoseFrame,
  computeSessionSummary,
  createBiomechanicsState,
  jointAngleDeg,
  type PoseLandmark,
} from '@/lib/coach/biomechanics';
import { COACH_LESSONS, getLessonById } from '@/lib/coach/curriculum';
import { describe, expect, it } from 'vitest';

function makeNeutralPose(
  overrides: Partial<Record<number, Partial<PoseLandmark>>> = {}
): PoseLandmark[] {
  const pts: PoseLandmark[] = Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
    visibility: 0.95,
  }));
  // Neutral tight-guard boxing stance
  pts[0] = { x: 0.5, y: 0.25, z: 0, visibility: 0.99 }; // nose
  pts[11] = { x: 0.4, y: 0.4, z: 0, visibility: 0.99 }; // left shoulder
  pts[12] = { x: 0.6, y: 0.4, z: 0, visibility: 0.99 }; // right shoulder
  pts[13] = { x: 0.38, y: 0.52, z: 0, visibility: 0.99 }; // left elbow
  pts[14] = { x: 0.62, y: 0.52, z: 0, visibility: 0.99 }; // right elbow
  pts[15] = { x: 0.45, y: 0.34, z: 0, visibility: 0.99 }; // left wrist (high guard)
  pts[16] = { x: 0.55, y: 0.34, z: 0, visibility: 0.99 }; // right wrist (high guard)
  pts[23] = { x: 0.42, y: 0.72, z: 0, visibility: 0.99 }; // left hip
  pts[24] = { x: 0.58, y: 0.72, z: 0, visibility: 0.99 }; // right hip

  for (const [idxStr, patch] of Object.entries(overrides)) {
    const idx = Number(idxStr);
    pts[idx] = { ...pts[idx], ...patch };
  }
  return pts;
}

describe('Boxing Coach curriculum', () => {
  it('provides a complete 7-day bilingual curriculum', () => {
    expect(COACH_LESSONS).toHaveLength(7);
    for (let i = 0; i < COACH_LESSONS.length; i++) {
      const lesson = COACH_LESSONS[i];
      expect(lesson.day).toBe(i + 1);
      expect(lesson.en.title.length).toBeGreaterThan(3);
      expect(lesson.zh.title.length).toBeGreaterThan(2);
      expect(lesson.en.cues.length).toBeGreaterThanOrEqual(3);
      expect(lesson.zh.cues.length).toBeGreaterThanOrEqual(3);
      expect(lesson.combos.length).toBeGreaterThanOrEqual(3);
    }
    expect(getLessonById('unknown-id').day).toBe(1);
  });
});

describe('Boxing Coach biomechanics analyzer', () => {
  it('computes joint angles accurately', () => {
    const angle = jointAngleDeg(
      { x: 0, y: 1, z: 0 },
      { x: 0, y: 0, z: 0 },
      { x: 1, y: 0, z: 0 }
    );
    expect(Math.round(angle)).toBe(90);
  });

  it('keeps 100% guard score when both hands stay up', () => {
    let state = createBiomechanicsState();
    const pose = makeNeutralPose();
    for (let t = 0; t < 10; t++) {
      const res = analyzePoseFrame(state, pose, t * 100);
      state = res.state;
      expect(res.events).toHaveLength(0);
    }
    expect(state.guardTight).toBe(true);
    expect(state.guardDrops).toBe(0);
    expect(computeSessionSummary(state, 0).guardScore).toBe(100);
  });

  it('flags guard_drop when hands stay below shoulder line past threshold', () => {
    let state = createBiomechanicsState();
    // Calibrate first
    state = analyzePoseFrame(state, makeNeutralPose(), 0).state;

    // Drop left hand below shoulder (y = 0.56 > 0.4 + 0.08)
    const droppedPose = makeNeutralPose({ 15: { y: 0.56 } });
    const r1 = analyzePoseFrame(state, droppedPose, 100);
    expect(r1.state.guardTight).toBe(false);
    expect(r1.events).toHaveLength(0);

    // Held past 600ms -> alert fires
    const r2 = analyzePoseFrame(r1.state, droppedPose, 800);
    expect(r2.state.guardDrops).toBe(1);
    expect(r2.events.some((e) => e.kind === 'guard_drop')).toBe(true);
  });

  it('detects left jab & right cross with hip rotation and respects cooldown', () => {
    let state = createBiomechanicsState();
    state = analyzePoseFrame(state, makeNeutralPose(), 0).state;

    // Left jab extended straight out to the left
    const jabPose = makeNeutralPose({
      13: { x: 0.28, y: 0.4 },
      15: { x: 0.16, y: 0.4 },
    });
    const rJab = analyzePoseFrame(state, jabPose, 400);
    expect(rJab.state.leftPunches).toBe(1);
    expect(rJab.state.punches).toBe(1);
    expect(
      rJab.events.some((e) => e.kind === 'good_punch' && e.hand === 'left')
    ).toBe(true);

    // Holding extended arm should not double-count
    const rHold = analyzePoseFrame(rJab.state, jabPose, 500);
    expect(rHold.state.punches).toBe(1);

    // Return to guard, then throw right cross with hip rotation (narrowed hips)
    const rGuard = analyzePoseFrame(rHold.state, makeNeutralPose(), 700);
    const crossPose = makeNeutralPose({
      14: { x: 0.72, y: 0.4 },
      16: { x: 0.84, y: 0.4 },
      23: { x: 0.46, y: 0.72 },
      24: { x: 0.54, y: 0.72 },
    });
    const rCross = analyzePoseFrame(rGuard.state, crossPose, 900);
    expect(rCross.state.rightPunches).toBe(1);
    expect(rCross.state.punches).toBe(2);
    expect(rCross.state.hipRotations).toBe(1);
  });

  it('detects slip and duck head movement from baseline', () => {
    let state = createBiomechanicsState();
    state = analyzePoseFrame(state, makeNeutralPose(), 0).state;

    // Slip right: nose shifts > 0.28 * 0.2 = 0.056
    const slipPose = makeNeutralPose({ 0: { x: 0.58, y: 0.25 } });
    const rSlip = analyzePoseFrame(state, slipPose, 1000);
    expect(rSlip.state.slips).toBe(1);
    expect(rSlip.events.some((e) => e.kind === 'good_slip')).toBe(true);

    // Duck: nose drops > 0.24 * 0.2 = 0.048
    const duckPose = makeNeutralPose({ 0: { x: 0.5, y: 0.32 } });
    const rDuck = analyzePoseFrame(rSlip.state, duckPose, 2000);
    expect(rDuck.state.ducks).toBe(1);
    expect(rDuck.events.some((e) => e.kind === 'good_duck')).toBe(true);
  });
});
