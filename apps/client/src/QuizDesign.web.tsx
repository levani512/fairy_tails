import React, { useEffect, useRef } from 'react';
import type { QuizDesignProps } from './StoryDesign.types';
import { Icon } from './StoryDesignIcons';
import { quizResultMessage } from './quiz-result';
import './QuizDesign.css';

export function QuizDesign(p: QuizDesignProps) {
  const area = useRef<HTMLDivElement>(null);
  useEffect(() => {
    area.current?.scrollTo({ top: 0 });
  }, [p.index]);
  const dots = (mobile = false) => (
    <div
      className={`fq-dots ${mobile ? 'fq-dots-mobile' : ''}`}
      aria-label="Quiz progress"
    >
      {Array.from({ length: p.total }, (_, i) => (
        <span
          key={i}
          className={`${i === p.index && !p.finished ? 'active' : ''} ${i < p.index ? 'done' : ''}`}
          aria-label={`Question ${i + 1}${i === p.index && !p.finished ? ', current' : i < p.index ? ', complete' : ''}`}
          aria-current={i === p.index && !p.finished ? 'step' : undefined}
        />
      ))}
    </div>
  );
  return (
    <div
      className="fq-layout"
      style={
        {
          '--fq-cover': p.coverUrl
            ? `url(${JSON.stringify(p.coverUrl)})`
            : 'none',
        } as React.CSSProperties
      }
    >
      <section className="fq-area">
        <button
          className="fq-panel-close"
          onClick={p.onHome}
          aria-label="Exit quiz"
        >
          <Icon name="close" size={22} />
        </button>
        {(p.feedback === 'correct' || p.finished) && (
          <DesignConfetti key={`${p.index}-${p.finished}`} />
        )}
        {p.finished ? (
          <div className="fq-result" aria-live="polite">
            <span className="fq-kicker">Quiz Complete</span>
            <h1>{quizResultMessage(p.score, p.scoredCount)}</h1>
            <p className="fq-result-score">
              {p.scoredCount ? (
                <>
                  You got{' '}
                  <strong>
                    {p.score} out of {p.scoredCount}
                  </strong>{' '}
                  correct.
                </>
              ) : (
                'You reached the end of the quiz.'
              )}
            </p>
            {p.notice && <p className="fq-progress-note">{p.notice}</p>}
          </div>
        ) : (
          <div
            ref={area}
            className={`fq-content ${!p.question?.answers.length ? 'fq-open-question' : ''}`}
          >
            <h1>{p.question?.question}</h1>
            <div
              className="fq-answers"
              role="radiogroup"
              aria-label="Answer choices"
            >
              {p.question?.answers.map((answer, i) => {
                const correct = !!p.feedback && i === p.question?.correctAnswer;
                const wrong = p.feedback === 'wrong' && p.selected === i;
                return (
                  <button
                    key={i}
                    role="radio"
                    aria-checked={p.selected === i}
                    disabled={!!p.feedback}
                    className={`${p.selected === i ? 'selected' : ''} ${correct ? 'correct' : wrong ? 'wrong' : ''}`}
                    onClick={() => p.onSelect(i)}
                  >
                    <span className="fq-answer-letter">
                      {String.fromCharCode(65 + i)}
                    </span>
                    <span className="fq-answer-copy">{answer}</span>
                    {(correct || wrong) && (
                      <span className="fq-answer-result" aria-hidden="true">
                        {correct ? '\u2713' : '\u00d7'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {dots(true)}
      </section>
      <aside className="fq-sidebar">
        <h2 className="fq-story-title">{p.title}</h2>
        {(p.thumbnailUrl || p.coverUrl) && (
          <div className="fq-cover">
            <img src={p.thumbnailUrl || p.coverUrl} alt={`${p.title} thumbnail`}
              onError={(event) => {
                if (p.coverUrl && event.currentTarget.getAttribute('src') !== p.coverUrl)
                  event.currentTarget.src = p.coverUrl;
              }} />
          </div>
        )}
        <div className="fq-navigation">
        {dots()}
        <button
          className="fq-next"
          onClick={p.finished ? p.onHome : p.onNext}
          disabled={!p.finished && p.nextDisabled}
        >
          {p.finished ? 'Done' : 'Next Question'}
        </button>
        </div>
      </aside>
    </div>
  );
}

function DesignConfetti() {
  return (
    <div className="ft-quiz-confetti" aria-hidden="true">
      {Array.from({ length: 36 }, (_, i) => (
        <span
          key={i}
          style={
            {
              '--confetti-x': `${Math.cos(i * 2.4) * (100 + i * 5)}px`,
              '--confetti-y': `${Math.sin(i * 2.4) * (100 + i * 4)}px`,
              '--confetti-rotation': `${i * 47}deg`,
              '--confetti-color': [
                '#f4a339',
                '#65bec4',
                '#e66c4d',
                '#87b977',
                '#b897d6',
              ][i % 5],
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
