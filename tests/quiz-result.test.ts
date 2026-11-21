import { expect, it } from 'vitest';
import { quizResultMessage } from '../apps/client/src/quiz-result';

it('uses the high-score message starting at 80 percent', () => {
  expect(quizResultMessage(4, 5)).toBe('Wonderful story remembering!');
  expect(quizResultMessage(5, 5)).toBe('Wonderful story remembering!');
  expect(quizResultMessage(3, 5)).toBe('Good remembering! Keep exploring!');
});
it('encourages lower scores and handles unscored questions separately', () => {
  expect(quizResultMessage(1, 2)).toBe('Good remembering! Keep exploring!');
  expect(quizResultMessage(1, 3)).toContain('Let’s read again!');
  expect(quizResultMessage(0, 0)).toBe('You explored every question!');
});
