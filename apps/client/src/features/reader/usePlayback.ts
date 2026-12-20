import type { DesignOptions } from '../../StoryDesign.types';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Platform } from 'react-native';
import { useVideoPlayer } from 'expo-video';
import {
  useAudioPlayer,
  useAudioPlayerStatus,
  createAudioPlayer,
} from 'expo-audio';
import type { Page } from '../../../../../packages/shared/src/index';
import { CueTimeline } from '../../../../../packages/story-player/src/index';
import {
  illustrationStartMs,
  AUTO_PAGE_PAUSE_MS,
} from '../../narration-video-timing';

export type PlaybackOptions = {
  page: Page;
  paused: boolean;
  onNarrating: (v: boolean) => void;
  autoNarration: boolean;
  soundEffects: boolean;
  design?: DesignOptions;
  onAutoNext?: () => void;
};
export function usePlayback({
  page,
  paused: playbackPaused,
  onNarrating,
  autoNarration,
  soundEffects,
  design,
  onAutoNext,
}: PlaybackOptions) {
  const narration = useAudioPlayer(page.narration?.url ?? null, {
      updateInterval: 50,
    }),
    status = useAudioPlayerStatus(narration);
  const [narrationPosition, setNarrationPosition] = useState(0);
  const [turning, setTurning] = useState(
    Platform.OS === 'web' && !!(design?.previousImage || design?.previousVideo),
  );
  // Keep video, narration, and page effects on the same paused timeline
  // until the outgoing illustration has finished turning.
  const paused = playbackPaused || turning;
  const [narrationFinished, setNarrationFinished] = useState(false);
  const [videoFinished, setVideoFinished] = useState(!page.video);
  const videoStarted = useRef(false);
  const autoNext = useRef(onAutoNext);
  autoNext.current = onAutoNext;
  useEffect(() => {
    if (status.didJustFinish) setNarrationFinished(true);
  }, [status.didJustFinish]);
  useEffect(() => {
    if (
      !narrationFinished ||
      !videoFinished ||
      !autoNarration ||
      paused ||
      !page.narration ||
      !onAutoNext
    )
      return;
    const timer = setTimeout(() => autoNext.current?.(), AUTO_PAGE_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [narrationFinished, videoFinished, autoNarration, paused, !!onAutoNext]);
  const narrationStart = useRef(Date.now());
  const finishTurn = useCallback(() => {
    narrationStart.current = Date.now();
    setTurning(false);
  }, []);
  useEffect(() => {
    let frame: number;
    const update = () => {
      setNarrationPosition(narration.currentTime * 1000);
      frame = requestAnimationFrame(update);
    };
    update();
    return () => cancelAnimationFrame(frame);
  }, [narration]);
  const video = useVideoPlayer(page.video?.url ?? null, (p) => {
    p.muted = true;
    p.loop = false;
    p.timeUpdateEventInterval = 0.05;
  });
  const [videoFailed, setVideoFailed] = useState(false),
    [error, setError] = useState('');
  const [illustrationFailed, setIllustrationFailed] = useState(false);
  const effects = useRef<
      {
        player: ReturnType<typeof createAudioPlayer>;
        animation: boolean;
        durationMs?: number;
      }[]
    >([]),
    animationCues = useRef(new CueTimeline()),
    pageCues = useRef(new CueTimeline()),
    fade = useRef(new Animated.Value(0)).current;
  const animationStart = useRef(Date.now()),
    pausedAt = useRef<number | null>(null);
  const effectsEnabled = useRef(soundEffects);
  effectsEnabled.current = soundEffects;
  const effectsPaused = useRef(paused);
  effectsPaused.current = paused;
  function stopEffects(animation?: boolean) {
    effects.current = effects.current.filter((effect) => {
      if (animation !== undefined && effect.animation !== animation)
        return true;
      effect.player.pause();
      effect.player.remove();
      return false;
    });
  }
  function cue(indices: number[], animation: boolean) {
    if (effectsPaused.current || !effectsEnabled.current) return;
    const cues = page.effects.filter((e) => e.animation === animation);
    indices.forEach((i) => {
      const effect = cues[i],
        player = createAudioPlayer(effect.asset.url);
      player.volume = effect.volume;
      player.play();
      effects.current.push({
        player,
        animation,
        durationMs: effect.durationMs,
      });
    });
  }
  useEffect(() => {
    fade.setValue(0);
    Animated.timing(fade, {
      toValue: 1,
      duration: page.transition === 'none' ? 0 : page.transitionMs,
      useNativeDriver: true,
    }).start();
    return () => {
      stopEffects();
    };
  }, []);
  useEffect(() => {
    onNarrating(autoNarration && status.playing);
    if (page.narration && autoNarration && status.isLoaded === false)
      setError('Loading narration…');
    else setError('');
  }, [status.playing, status.isLoaded, autoNarration]);
  useEffect(() => {
    if (paused) {
      narration.pause();
      video.pause();
      effects.current.forEach(({ player }) => player.pause());
      pausedAt.current = Date.now();
    } else {
      if (pausedAt.current) {
        animationStart.current += Date.now() - pausedAt.current;
        narrationStart.current += Math.max(
          0,
          Date.now() - Math.max(pausedAt.current, narrationStart.current),
        );
        pausedAt.current = null;
        effects.current.forEach(({ player }) => player.play());
      }
    }
  }, [paused]);
  useEffect(() => {
    narration.muted = !autoNarration;
    if (
      !page.narration ||
      !autoNarration ||
      paused ||
      turning ||
      narrationFinished
    ) {
      narration.pause();
      return;
    }
    const remainingDelay = Math.max(
      0,
      page.delayMs - (Date.now() - narrationStart.current),
    );
    const timer = setTimeout(() => narration.play(), remainingDelay);
    return () => clearTimeout(timer);
  }, [autoNarration, paused, narration, turning, narrationFinished]);
  useEffect(() => {
    if (!page.video || paused || videoFinished) return;
    const syncVideo = () => {
      if (!autoNarration || !page.narration) {
        videoStarted.current = true;
        video.play();
        return;
      }
      const duration = video.duration * 1000;
      if (!(duration > 0)) return;
      const start = illustrationStartMs(
        narration.duration > 0 ? narration.duration * 1000 : page.durationMs,
        duration,
      );
      if (
        !videoStarted.current &&
        (narration.playing || narrationFinished) &&
        narration.currentTime * 1000 >= start
      ) {
        videoStarted.current = true;
      }
      if (videoStarted.current && (narration.playing || narrationFinished)) {
        if (!video.playing) video.play();
      } else if (video.playing) video.pause();
    };
    syncVideo();
    const timer = setInterval(syncVideo, 25);
    return () => clearInterval(timer);
  }, [
    paused,
    autoNarration,
    narrationFinished,
    videoFinished,
    narration,
    video,
  ]);
  useEffect(() => {
    if (!soundEffects) stopEffects();
  }, [soundEffects]);
  useEffect(() => {
    const sub = video.addListener('statusChange', (e) => {
      if (e.status === 'error') {
        setVideoFailed(true);
        setVideoFinished(true);
      }
    });
    const ended = video.addListener('playToEnd', () => setVideoFinished(true));
    return () => {
      sub.remove();
      ended.remove();
    };
  }, [video]);
  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      // Do not consume cues while a turn or pause is blocking playback,
      // even if a previously scheduled tick runs before effect cleanup.
      if (effectsPaused.current) return;
      effects.current = effects.current.filter((effect) => {
        const done =
          effect.durationMs !== undefined &&
          effect.player.currentTime * 1000 >= effect.durationMs;
        if (done) {
          effect.player.pause();
          effect.player.remove();
          return false;
        }
        return true;
      });
      const position =
        page.video && !videoFailed
          ? video.currentTime * 1000
          : Date.now() - animationStart.current;
      if (!autoNarration || !page.narration) {
        cue(
          pageCues.current.advance(
            Math.max(0, Date.now() - animationStart.current - page.delayMs),
            page.effects.filter((e) => !e.animation),
          ),
          false,
        );
      }
      if (!page.video || videoFailed || videoStarted.current)
        cue(
          animationCues.current.advance(
            position,
            page.effects.filter((e) => e.animation),
          ),
          true,
        );
    }, 50);
    return () => clearInterval(timer);
  }, [paused, videoFailed, autoNarration]);
  useEffect(() => {
    if (!paused && autoNarration && page.narration)
      cue(
        pageCues.current.advance(
          status.currentTime * 1000,
          page.effects.filter((e) => !e.animation),
        ),
        false,
      );
  }, [status.currentTime, paused, autoNarration]);

  return {
    narrationPosition,
    turning,
    finishTurn,
    fade,
    videoFailed,
    video,
    error,
    illustrationFailed,
    setIllustrationFailed,
  };
}
