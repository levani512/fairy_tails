import { expect, it } from 'vitest';
import {
  currentNarrationTarget,
  narrationTargets,
} from '../apps/cms/src/bulk-narration';
const pages = [
  { id: 'first', name: 'First', defaultNarration: { text: 'Hello' } },
  { id: 'second', defaultNarration: { text: 'World', narration: 10 } },
  { id: 'third', defaultNarration: { text: '' } },
];
it('generates missing narration without replacing existing recordings by default', () => {
  const result = narrationTargets(pages, 'generate', true);
  expect(result.targets.map((t) => t.id)).toEqual(['first']);
  expect(result.skipped).toHaveLength(2);
  expect(narrationTargets(pages, 'generate', false).targets).toHaveLength(2);
});
it('syncs only pages with text and audio and accepts populated media', () => {
  expect(
    narrationTargets(pages, 'sync', true).targets.map((t) => t.id),
  ).toEqual(['second']);
  expect(
    narrationTargets(
      [{ id: 'a', defaultNarration: { text: 'A', narration: { id: 10 } } }],
      'sync',
      false,
    ).targets[0].audioId,
  ).toBe('10');
});
it('follows stable page IDs after reordering and rejects stale results', () => {
  const target = narrationTargets(pages, 'sync', true).targets[0];
  expect(currentNarrationTarget([...pages].reverse(), target)).toBe(1);
  expect(currentNarrationTarget([pages[1], pages[0]], target)).toBe(0);
  expect(() =>
    currentNarrationTarget(
      [{ ...pages[1], defaultNarration: { text: 'Changed', narration: 10 } }],
      target,
    ),
  ).toThrow('changed');
  expect(() =>
    currentNarrationTarget(
      [{ ...pages[1], defaultNarration: { text: 'World', narration: 11 } }],
      target,
    ),
  ).toThrow('changed');
  expect(() => currentNarrationTarget([], target)).toThrow('removed');
});

it('does not assign a late result after a voice edit', () => {
  const target = narrationTargets(pages, 'generate', true).targets[0];
  const edited = {
    ...pages[0],
    defaultNarration: { text: 'Hello', voiceId: 'different' },
  };
  expect(() => currentNarrationTarget([edited], target)).toThrow('changed');
});
