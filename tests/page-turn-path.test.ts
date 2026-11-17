import { expect, it } from 'vitest';
import { paperTurnPaths, roundedPaperPath } from '../apps/client/src/page-turn-path';

it('rounds a paper corner with a quadratic curve', () => {
  const path = roundedPaperPath([[0, 0], [1, 0], [1, 1], [0, 1]]);
  expect(path).toContain('Q 1 1 0.945 1');
  expect(path).not.toMatch(/NaN|Infinity/);
});
it('keeps compatible path commands throughout both turn directions', () => {
  for (const backwards of [false, true]) {
    const paths = paperTurnPaths(backwards);
    for (const frames of [paths.sheet, paths.curl]) {
      const commands = frames.map(path => path.match(/[MLQZ]/g)?.join(''));
      expect(new Set(commands).size).toBe(1);
      expect(frames.join()).not.toMatch(/NaN|Infinity/);
      expect(frames[1]).toContain(' Q ');
    }
  }
});
it('mirrors the collapsed page to the opposite spine for backward turns', () => {
  expect(paperTurnPaths(false).sheet[3]).toMatch(/^M 0 0 /);
  expect(paperTurnPaths(true).sheet[3]).toMatch(/^M 1 0 /);
});
