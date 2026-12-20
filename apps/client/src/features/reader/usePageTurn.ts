import { captureTurningPage } from '../../StoryDesign';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { prepareVideoPreview } from '../../video-preview';
import type { Manifest } from '../../../../../packages/shared/src/index';

export type StoryPlayerProps = {
  manifest: Manifest;
  index: number;
  setIndex: (n: number) => void;
  onExit: () => void;
  onComplete: () => void;
};
export function usePageTurn(
  { manifest, index, setIndex, onExit, onComplete }: StoryPlayerProps,
  resumePlayback: () => void,
) {
  const [replay, setReplay] = useState(0);
  const [turn, setTurn] = useState<{
    previousImage?: string;
    incomingImage?: string;
    previousVideo?: { url: string; time: number };
    backwards: boolean;
  }>();
  const [preparingPage, setPreparingPage] = useState(false);
  const preparingPageRef = useRef(false);
  const finishPageNavigation = useCallback(() => {
    preparingPageRef.current = false;
    setPreparingPage(false);
  }, []);
  const navigationGeneration = useRef(0);
  useEffect(
    () => () => {
      navigationGeneration.current++;
    },
    [],
  );
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    for (const next of manifest.pages.slice(index + 1, index + 3)) {
      if (next.video) void prepareVideoPreview(next.video.url);
    }
  }, [index, manifest]);
  const [leaving, setLeaving] = useState(false),
    leaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(
    () => () => {
      if (leaveTimer.current) clearTimeout(leaveTimer.current);
    },
    [],
  );
  const page = manifest.pages[index],
    music = page.music ?? manifest.music;
  const leave = (complete: boolean) => {
    if (leaveTimer.current) return;
    navigationGeneration.current++;
    setLeaving(true);
    leaveTimer.current = setTimeout(
      complete ? onComplete : onExit,
      music?.fadeMs ?? 0,
    );
  };
  const changePage = async (target: number) => {
    if (
      leaving ||
      preparingPageRef.current ||
      target === index ||
      target < 0 ||
      target >= manifest.pages.length
    )
      return;
    if (Platform.OS !== 'web') {
      setIndex(target);
      return;
    }
    preparingPageRef.current = true;
    setPreparingPage(true);
    const generation = ++navigationGeneration.current;
    const next = manifest.pages[target];
    const incomingImage = next.video
      ? await prepareVideoPreview(next.video.url)
      : undefined;
    if (generation !== navigationGeneration.current) return;
    const outgoing = captureTurningPage();
    setTurn({
      ...outgoing,
      incomingImage,
      backwards: target < index,
    });
    setIndex(target);
    // Another tap can replace the ongoing turn as soon as its still is ready.
    // The current page's visible preview is captured instead of its paused video.
    finishPageNavigation();
  };
  const advancePage = () => {
    void changePage(index + 1);
  };

  function replayPage() {
    navigationGeneration.current++;
    finishPageNavigation();
    setTurn(undefined);
    resumePlayback();
    setReplay((value) => value + 1);
  }
  return {
    replay,
    turn,
    preparingPage,
    leaving,
    page,
    music,
    leave,
    changePage,
    advancePage,
    replayPage,
  };
}
