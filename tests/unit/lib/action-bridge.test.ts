import {
  GOLDEN_ACTION_TARGETS,
  mapRingEventToClipId,
  resolveComboActions,
} from '@/lib/coach/action-bridge';
import { getActionClip } from '@/lib/brawlverse/actions';
import { describe, expect, it } from 'vitest';

describe('Mixamo Action Library <-> AI Coach & Ring Bridge', () => {
  it('keeps every GoldenPoseTarget aligned with canonical ACTION_CLIPS', () => {
    for (const [clipId, target] of Object.entries(GOLDEN_ACTION_TARGETS)) {
      expect(target.clipId).toBe(clipId);
      expect(getActionClip(clipId)).not.toBeNull();
    }
  });

  it('parses Tyson DUCK-3-6 and Ali 1-1-2 combos into ordered action sequences', () => {
    const tyson = resolveComboActions('DUCK-3-6');
    expect(tyson.map((s) => s.clipId)).toEqual([
      'defense_duck',
      'strike_hook',
      'strike_uppercut',
    ]);

    const holyfield = resolveComboActions('GUARD-2-3-2');
    expect(holyfield.map((s) => s.clipId)).toEqual([
      'defense_block',
      'strike_cross',
      'strike_hook',
      'strike_cross',
    ]);
  });

  it('maps live /ring events to canonical Mixamo clip IDs', () => {
    expect(mapRingEventToClipId('jab')).toBe('strike_jab');
    expect(mapRingEventToClipId('slip')).toBe('defense_dodge_r');
    expect(mapRingEventToClipId('ko')).toBe('react_ko');
    expect(getActionClip(mapRingEventToClipId('victory'))).not.toBeNull();
  });
});
