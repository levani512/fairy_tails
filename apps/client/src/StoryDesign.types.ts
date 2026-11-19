import type React from 'react';
import type { Page } from '../../../packages/shared/src';

export type DesignOptions = {
  largeText: boolean;
  watch: boolean;
  description?: string;
  previousImage?: string;
  incomingImage?: string;
  previousVideo?: { url: string; time: number };
  backwards?: boolean;
};
export type StoryDesignProps = {
  quiz?: boolean;
  title: string;
  index: number;
  total: number;
  paused: boolean;
  disabled: boolean;
  autoNarration: boolean;
  music: boolean;
  effects: boolean;
  rotate: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onPause: () => void;
  onExit: () => void;
  onNarration: () => void;
  onMusic: () => void;
  onEffects: () => void;
  children: (options: DesignOptions) => React.ReactNode;
};
export type EndingProps = {
  storyId: string;
  language: string;
  disabled: boolean;
  hasQuiz: boolean;
  onHome: () => void;
  onReplay: () => void;
  onQuiz: () => void;
};
export type QuizDesignProps = {
  largeText?: boolean;
  title: string;
  coverUrl?: string;
  index: number;
  total: number;
  question?: { question: string; answers: string[] };
  selected: number | null;
  feedback: 'correct' | 'wrong' | null;
  finished: boolean;
  score: number;
  scoredCount: number;
  notice: string;
  nextDisabled: boolean;
  onSelect: (index: number) => void;
  onNext: () => void;
  onRetry: () => void;
};
export type DesignSceneProps = DesignOptions & {
  page: Page;
  position: number;
  enabled: boolean;
  media: React.ReactNode;
  replay: () => void;
  onTurnComplete?: () => void;
  ending?: React.ReactNode;
  error?: string;
};
