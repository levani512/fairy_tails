import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { useAudioPlayer } from 'expo-audio';
import type {
  Language,
  QuizQuestion,
} from '../../../../../packages/shared/src/index';
import { shuffleQuizAnswers } from '../../quiz-order';
import type { QuizAttempt } from '../../../../../packages/shared/src/family';
import { quizChild, recordAttempt } from '../../family-store';
import { quizActionLabel } from './navigation';
import { randomUUID } from '../../uuid';

type AudioPlayer = ReturnType<typeof useAudioPlayer>;
type QuizOptions = {
  title: string;
  questions: QuizQuestion[];
  onHome: () => void;
  storyId: string;
  language: Language;

  quizSound: boolean;
  correctSound: AudioPlayer;
  wrongSound: AudioPlayer;
  winSound: AudioPlayer;
  resetScroll: () => void;
};

export function useQuizSession({
  title,
  questions,
  onHome,
  storyId,
  language,
  quizSound,
  correctSound,
  wrongSound,
  winSound,
  resetScroll,
}: QuizOptions) {
  const [index, setIndex] = useState(0);
  const [shuffledQuestions, setShuffledQuestions] = useState(() =>
    shuffleQuizAnswers(questions),
  );
  const [selected, setSelected] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);
  const [score, setScore] = useState(0);
  const childAtStart = useRef<ReturnType<typeof quizChild> | null>(null);
  const responses = useRef<QuizAttempt['answers']>([]);
  const attemptId = useRef(randomUUID());
  const savedAttempt = useRef(false);
  const [saveNotice, setSaveNotice] = useState('');
  useEffect(() => {
    childAtStart.current ??= quizChild();
  }, []);
  const [appPaused, setAppPaused] = useState(
    AppState.currentState !== 'active',
  );
  const locked = useRef(false),
    exited = useRef(false);
  const soundSequence = useRef(0);
  const finished = index === questions.length,
    question = shuffledQuestions[index];
  const openEnded = !finished && question.answers.length === 0;
  const scoredCount = questions.filter((q) => q.answers.length > 0).length;
  useEffect(() => {
    if (!finished || savedAttempt.current) return;
    savedAttempt.current = true;
    const answers = [...responses.current],
      id = attemptId.current;
    void (async () => {
      const selectedChild = await (childAtStart.current ?? quizChild());
      if (!selectedChild.child) {
        setSaveNotice(
          'Choose a child profile in Parental Center to track future quizzes.',
        );
        return;
      }
      await recordAttempt(selectedChild.owner, {
        id,
        childId: selectedChild.child.id,
        storyId,
        storyTitle: title,
        language,
        completedAt: new Date().toISOString(),
        answers,
      });
      setSaveNotice(`Progress saved for ${selectedChild.child.name}.`);
    })().catch(() => {
      setSaveNotice('Progress could not be saved on this device.');
    });
  }, [finished, storyId, title, language]);
  useEffect(() => {
    if (!finished || !quizSound) return;
    let active = true;
    void winSound
      .seekTo(0)
      .then(() => {
        if (active && !exited.current) winSound.play();
      })
      .catch(() => {});
    return () => {
      active = false;
      winSound.pause();
    };
  }, [finished, quizSound, winSound]);
  useEffect(() => {
    exited.current = false;
    return () => {
      exited.current = true;
      soundSequence.current++;
    };
  }, []);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      setAppPaused(state !== 'active');
      if (state !== 'active') {
        correctSound.pause();
        wrongSound.pause();
        winSound.pause();
      }
    });
    return () => subscription.remove();
  }, [correctSound, wrongSound, winSound]);
  const exit = () => {
    exited.current = true;
    locked.current = true;
    soundSequence.current++;
    correctSound.pause();
    wrongSound.pause();
    winSound.pause();
    onHome();
  };
  const next = () => {
    if (finished || exited.current) return;
    // Keep reviewed answers visible until the reader chooses to continue.
    if (feedback || openEnded) {
      if (openEnded) responses.current[index] = { question: question.question };
      soundSequence.current++;
      correctSound.pause();
      wrongSound.pause();
      setIndex(index + 1);
      setSelected(null);
      setFeedback(null);
      locked.current = false;
      resetScroll();
      return;
    }
    if (locked.current || selected === null) return;
    locked.current = true;
    const correct = selected === question.correctAnswer;
    responses.current[index] = {
      question: question.question,
      selected: question.answers[selected],
      correct,
    };
    setFeedback(correct ? 'correct' : 'wrong');
    if (correct) setScore((s) => s + 1);
    if (quizSound) {
      const sound = ++soundSequence.current;
      const player = correct ? correctSound : wrongSound;
      void player
        .seekTo(0)
        .then(() => {
          if (!exited.current && sound === soundSequence.current) player.play();
        })
        .catch(() => {});
    }
  };
  const nextDisabled = !openEnded && selected === null;
  const nextLabel = quizActionLabel(
    openEnded,
    !!feedback,
    index === questions.length - 1,
  );

  function selectAnswer(value: number) {
    if (!locked.current && !finished) setSelected(value);
  }
  function retry() {
    locked.current = false;
    responses.current = [];
    attemptId.current = randomUUID();
    savedAttempt.current = false;
    setSaveNotice('');
    setShuffledQuestions(shuffleQuizAnswers(questions));
    setIndex(0);
    setScore(0);
    setSelected(null);
    setFeedback(null);
  }
  return {
    index,
    question,
    selected,
    feedback,
    finished,
    score,
    scoredCount,
    saveNotice,
    nextDisabled,
    nextLabel,
    appPaused,
    openEnded,
    exit,
    next,
    retry,
    selectAnswer,
  };
}
