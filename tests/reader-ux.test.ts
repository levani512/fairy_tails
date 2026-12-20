import { describe, it, expect } from 'vitest';
import {
  quizFeedback,
  quizActionLabel,
  answerIndexForKey,
} from '../apps/client/src/features/quiz/navigation';
import {
  matchingTags,
  toggleTag,
} from '../apps/client/src/features/lobby/tagSearch';
import type { Tag } from '../packages/shared/src/index';

describe('quiz navigation', () => {
  it('checks choices before allowing a move, even on the last question', () => {
    expect(quizActionLabel(false, false, false)).toBe('Check Answer');
    expect(quizActionLabel(false, false, true)).toBe('Check Answer');
    expect(quizActionLabel(false, true, false)).toBe('Next Question');
    expect(quizActionLabel(false, true, true)).toBe('See Results');
  });
  it('announces the correct answer only after checking a response', () => {
    const q = { answers: ['Red', 'Green!'], correctAnswer: 1 };
    expect(quizFeedback(null, q)).toBe('');
    expect(quizFeedback('wrong', q)).toBe(
      'Not quite. The correct answer is Green!',
    );
    expect(quizFeedback('correct', q)).toBe('Correct!');
  });
  it('skips grading for open questions', () => {
    expect(quizActionLabel(true, false, false)).toBe('Next Question');
    expect(quizActionLabel(true, false, true)).toBe('See Results');
  });
  it('wraps arrow selections and supports first and last without intercepting other keys', () => {
    expect(answerIndexForKey('ArrowUp', 0, 4)).toBe(3);
    expect(answerIndexForKey('ArrowRight', 3, 4)).toBe(0);
    expect(answerIndexForKey('ArrowLeft', 2, 4)).toBe(1);
    expect(answerIndexForKey('ArrowDown', 1, 4)).toBe(2);
    expect(answerIndexForKey('Home', 2, 4)).toBe(0);
    expect(answerIndexForKey('End', 1, 4)).toBe(3);
    expect(answerIndexForKey('Tab', 2, 4)).toBeUndefined();
    expect(answerIndexForKey('ArrowLeft', 0, 0)).toBeUndefined();
  });
});

describe('lobby tag picker', () => {
  const tags: Tag[] = [
    {
      id: 'tree',
      labels: { en: 'Tree', es: 'Árbol', ka: 'ხე' },
      active: true,
      order: 0,
    },
    { id: 'ocean', labels: { en: 'Ocean' }, active: true, order: 1 },
    { id: 'lion', labels: {}, active: true, order: 2 },
    { id: 'old', labels: { en: 'Ocean' }, active: false, order: 3 },
  ];
  it('searches active tags by displayed name with accent and case folding', () => {
    expect(matchingTags(tags, 'es', ' ARB ')).toEqual([tags[0]]);
    expect(matchingTags(tags, 'ka', 'ხე')).toEqual([tags[0]]);
    expect(matchingTags(tags, 'es', 'tree')).toEqual([]);
  });
  it('falls back to English then the tag id and preserves catalog order', () => {
    expect(matchingTags(tags, 'ka', 'ocean')).toEqual([tags[1]]);
    expect(matchingTags(tags, 'en', 'lion')).toEqual([tags[2]]);
    expect(matchingTags(tags, 'en', '')).toEqual(tags.slice(0, 3));
  });
  it('keeps a draft selection separate until applied', () => {
    const initial = ['tree'];
    const draft = toggleTag(initial, 'ocean');
    expect(initial).toEqual(['tree']);
    expect(draft).toEqual(['tree', 'ocean']);
    expect(toggleTag(draft, 'tree')).toEqual(['ocean']);
  });
});
