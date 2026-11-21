export function quizResultMessage(score: number, scoredCount: number): string {
  if (scoredCount === 0) return 'You explored every question!';
  if (score / scoredCount >= 0.8) return 'Wonderful story remembering!';
  if (score / scoredCount >= 0.5) return 'Good remembering! Keep exploring!';
  return 'Every story is a chance to learn. Let’s read again!';
}
