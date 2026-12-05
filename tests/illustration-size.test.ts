import { expect, it } from 'vitest';
import {
  illustrationSizeError,
  ILLUSTRATION_ASPECT,
} from '../packages/shared/src/illustration';
it('accepts landscape, portrait and square illustration dimensions', () => {
  expect(illustrationSizeError(2752, 1536)).toBeUndefined();
  for (const [width, height] of [
    [1536, 2752],
    [1376, 768],
    [2752, 1535],
    [1024, 1024],
    [3840, 2160],
  ]) {
    expect(illustrationSizeError(width, height)).toBeUndefined();
  }
  expect(ILLUSTRATION_ASPECT).toBe(2752 / 1536);
});

it('rejects unreadable dimensions', () => {
  for (const [width, height] of [[0, 0], [-1, 100], [100, NaN], [Infinity, 100]]) {
    expect(illustrationSizeError(width, height)).toBeDefined();
  }
});
