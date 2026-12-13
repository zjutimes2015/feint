import {
  computeSixAxisSummary,
  createDanceSessionState,
  getStepForElapsedSec,
  ORIGINAL_CHORUS_STEPS,
  scoreDanceFrame,
} from '@/lib/dance/choreography';
import type { PoseLandmark } from '@/lib/coach/biomechanics';
import { describe, expect, it } from 'vitest';

function makeDancerPose(
  overrides: Record<number, Partial<PoseLandmark>> = {}
): PoseLandmark[] {
  const pts: PoseLandmark[] = Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.5,
    z: 0,
    visibility: 0.99,
  }));
  pts[0] = { x: 0.5, y: 0.22, z: 0, visibility: 0.99 };
  pts[11] = { x: 0.4, y: 0.38, z: 0, visibility: 0.99 };
  pts[12] = { x: 0.6, y: 0.38, z: 0, visibility: 0.99 };
  pts[15] = { x: 0.36, y: 0.18, z: 0, visibility: 0.99 }; // wrists raised high
  pts[16] = { x: 0.64, y: 0.18, z: 0, visibility: 0.99 };
  for (const [idx, val] of Object.entries(overrides)) {
    pts[Number(idx)] = { ...pts[Number(idx)], ...val };
  }
  return pts;
}

describe('FEINT DANCE 30s Choreography & 6-Axis Pose Engine', () => {
  it('defines a complete 30-second 8-step original chorus', () => {
    expect(ORIGINAL_CHORUS_STEPS).toHaveLength(8);
    expect(getStepForElapsedSec(1).id).toBe('hands_up');
    expect(getStepForElapsedSec(14).id).toBe('cross_chest');
    expect(getStepForElapsedSec(29).id).toBe('victory_pose');
  });

  it('scores raised hands on SKY RAISE cleanly and computes 6-axis S/A grades', () => {
    let state = createDanceSessionState();
    for (let i = 0; i < 20; i++) {
      const res = scoreDanceFrame(state, makeDancerPose(), 1.0 + i * 0.1);
      state = res.state;
      expect(res.matched).toBe(true);
    }
    const summary = computeSixAxisSummary(state);
    expect(summary.overall).toBeGreaterThanOrEqual(75);
    expect(['S+', 'S', 'A']).toContain(summary.grade);
    expect(state.bestCombo).toBe(20);
  });

  it('gives low D-grade score (<25) when user stands completely still without matching moves', () => {
    let state = createDanceSessionState();
    const stillPose = makeDancerPose({
      15: { x: 0.42, y: 0.62 }, // wrists down at sides
      16: { x: 0.58, y: 0.62 },
    });
    for (let i = 0; i < 15; i++) {
      const res = scoreDanceFrame(state, stillPose, 1.0 + i * 0.1);
      state = res.state;
      expect(res.matched).toBe(false);
    }
    const summary = computeSixAxisSummary(state);
    expect(summary.overall).toBeLessThan(25);
    expect(summary.grade).toBe('D');
  });
});
