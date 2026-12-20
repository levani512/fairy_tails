export function quizActionLabel(
  openEnded: boolean,
  reviewed: boolean,
  last: boolean,
) {
  if (!openEnded && !reviewed) return 'Check Answer';
  return last ? 'See Results' : 'Next Question';
}

export function answerIndexForKey(key: string, index: number, count: number) {
  if (!count) return;
  switch (key) {
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    case 'ArrowLeft':
    case 'ArrowUp':
      return (index + count - 1) % count;
    case 'ArrowRight':
    case 'ArrowDown':
      return (index + 1) % count;
  }
}

export function quizFeedback(
  feedback: 'correct' | 'wrong' | null,
  question?: { answers: string[]; correctAnswer?: number },
) {
  if (!feedback) return '';
  if (feedback === 'correct') return 'Correct!';
  const answer =
    question?.correctAnswer === undefined
      ? undefined
      : question.answers[question.correctAnswer];
  return answer
    ? 'Not quite. The correct answer is ' +
        answer +
        (/[.?!]$/.test(answer) ? '' : '.')
    : 'Not quite.';
}
