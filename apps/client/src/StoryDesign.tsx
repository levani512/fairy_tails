import type {
  StoryDesignProps,
  DesignSceneProps,
  EndingProps,
  QuizDesignProps,
} from './StoryDesign.types';
// DOM presentation is resolved only by Metro's web target.
export function StoryDesign(_props: StoryDesignProps) {
  return null;
}
export function DesignScene(_props: DesignSceneProps) {
  return null;
}
export function DesignEnding(_props: EndingProps) {
  return null;
}
export function QuizDesign(_props: QuizDesignProps) {
  return null;
}

export function captureTurningPage(): Pick<
  DesignSceneProps,
  'previousImage' | 'previousVideo'
> {
  return {};
}
