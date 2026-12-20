import { useEffect, useMemo } from 'react';
import { AppState } from 'react-native';
import {
  type Manifest,
  type Language,
} from '../../../../../packages/shared/src/index';
import { readingPage, readingSession } from '../../reading-progress';

export function useReadingProgress({
  id,
  language,
  manifest,
  index,
  quiz,
}: {
  id: string;
  language: Language;
  manifest?: Manifest;
  index: number;
  quiz?: string;
}) {
  const session = useMemo(() => readingSession(id, language), [id, language]);
  const page = readingPage(manifest, index, quiz === '1');
  useEffect(() => {
    if (!page || manifest?.id !== id || manifest.language !== language) return;
    void session.checkpoint(page.index, page.complete);
  }, [session, manifest, id, language, page?.index, page?.complete]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') session.flush();
    });
    return () => sub.remove();
  }, [session]);

  return async function finishReading(finished: boolean) {
    const complete = finished || !!page?.complete;
    if (page) await session.exit(index, complete);

    return complete;
  };
}
