import { useEffect, useState } from 'react';
import type {
  Preview,
  Manifest,
  Language,
} from '../../../../../packages/shared/src/index';
import { api } from '../../api';
import { downloads } from '../../storage';
import { quizAvailable } from '../../lobby';

export function useQuizAvailability(
  selectedStory: Preview | null,
  language: Language,
  selectedStatus: string,
) {
  const [hasQuiz, setHasQuiz] = useState<boolean>();
  useEffect(() => {
    setHasQuiz(undefined);
    if (!selectedStory) return;
    const controller = new AbortController();
    const { signal } = controller;
    const id = selectedStory.id;
    void downloads
      .savedManifest(id, language)
      .catch(() => undefined)
      .then((saved) =>
        quizAvailable(selectedStory, saved, () =>
          api.get<Manifest>(
            `/stories/${encodeURIComponent(id)}/manifest`,
            { language },
            signal,
          ),
        ),
      )
      .then((available) => {
        if (!signal.aborted) setHasQuiz(available);
      })
      .catch(() => {
        // Keep a valid legacy quiz accessible if an optional check fails.
        if (!signal.aborted) setHasQuiz(selectedStory.hasQuiz ?? true);
      });
    return () => controller.abort();
  }, [selectedStory, language, selectedStatus]);
  return hasQuiz;
}
