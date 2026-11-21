import { paperTurnPaths } from './page-turn-path';
import { useReaderSettings } from './reader-settings';
import React, {
  useCallback,
  useId,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { activeWord, textSegments } from '../../../packages/story-player/src';
import type {
  StoryDesignProps,
  DesignSceneProps,
  EndingProps,
} from './StoryDesign.types';
import { Icon } from './StoryDesignIcons';
import './StoryDesign.css';
export { QuizDesign } from './QuizDesign.web';

// Capture the visible page before React replaces its media on navigation.
export function captureTurningPage(): Pick<
  DesignSceneProps,
  'previousImage' | 'previousVideo'
> {
  // This still frame is the visible page until Android paints its video.
  // Capturing the underlying paused video at that point can produce black.
  const preview = document.querySelector<HTMLImageElement>(
    '.ft-illustration-surface .ft-incoming-frame',
  );
  if (preview?.src) return { previousImage: preview.currentSrc || preview.src };
  const media = document.querySelector('.ft-illustration-card .ft-media');
  const video = media?.querySelector('video');
  if (video) {
    if (video.readyState >= 2 && video.videoWidth && video.videoHeight) {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const context = canvas.getContext('2d');
        if (context) {
          context.drawImage(video, 0, 0);
          return { previousImage: canvas.toDataURL('image/jpeg', 0.9) };
        }
      } catch {
        // Cross-origin media may forbid snapshots; retain this video and time.
      }
    }
    return {
      previousVideo: {
        url: video.currentSrc || video.src,
        time: video.currentTime,
      },
    };
  }
  const image = media?.querySelector('img');
  return { previousImage: image?.currentSrc || image?.src };
}

export function StoryDesign(p: StoryDesignProps) {
  const [settings, setSettings] = useState(false);
  const { settings: preferences, update } = useReaderSettings();
  const { largeText, watch } = preferences;
  const setLargeText = (value: boolean) => update({ largeText: value });
  const setWatch = (value: boolean) => update({ watch: value });
  const settingsRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const title = titleRef.current;
    const header = title?.closest('header');
    if (!title || !header) return;
    const fit = () => {
      title.style.removeProperty('font-size');
      const height = Number.parseFloat(
        getComputedStyle(title).getPropertyValue('--ft-title-fit-height'),
      );
      if (!height || !title.clientWidth) return;
      let size = Number.parseFloat(getComputedStyle(title).fontSize);
      while (
        size > 10 &&
        (title.scrollHeight > height || title.scrollWidth > title.clientWidth)
      ) {
        title.style.fontSize = `${--size}px`;
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(header);
    window.addEventListener('resize', fit);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [p.title, p.isEnding, watch]);
  useEffect(() => {
    if (!settings) return;
    const dismiss = (event: PointerEvent) => {
      if (!settingsRef.current?.contains(event.target as Node))
        setSettings(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSettings(false);
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [settings]);
  useEffect(() => setSettings(false), [p.index]);
  const toggle = (label: string, value: boolean, action: () => void) => (
    <button
      className="ft-setting-row"
      role="switch"
      aria-checked={value}
      onClick={action}
    >
      <span>{label}</span>
      <span className={`ft-toggle ${value ? 'ft-on' : ''}`}>
        <span />
      </span>
    </button>
  );
  const pageControls = (
    <div className="ft-page-controls">
      <button
        className="ft-round-button ft-nav-button"
        aria-label="Previous page"
        disabled={p.index === 0 || p.disabled}
        onClick={p.onPrevious}
      >
        <Icon name="back" />
      </button>
      <div className="ft-page-status" aria-live="polite">
        <span className="ft-page-current">{p.index + 1}</span>
        <span className="ft-page-total"> / {p.total}</span>
      </div>
      <button
        className="ft-round-button ft-nav-button"
        aria-label="Next page"
        disabled={p.index === p.total - 1 || p.disabled}
        onClick={p.onNext}
      >
        <Icon name="forward" />
      </button>
    </div>
  );
  return (
    <main className="ft-story-app">
      <section
        className={`ft-reader-shell ${p.quiz ? 'ft-quiz-reader' : 'ft-story-reader'} ${!p.quiz && watch && p.index < p.total - 1 ? 'ft-watch-reader' : ''}`}
        aria-label="FairyTails story reader"
      >
        <header className="ft-topbar">
          <div className="ft-story-brand">
            <span ref={titleRef} className="ft-story-header-title">
              {p.title}
            </span>
          </div>
          {p.quiz || p.isEnding ? <div /> : pageControls}
          <div className="ft-utility-controls">
            {!p.quiz && (
              <button
                className={`ft-round-button ft-play-button ${!p.paused ? 'ft-is-playing' : ''}`}
                style={p.isEnding ? { visibility: 'hidden', pointerEvents: 'none' } : undefined}
                aria-hidden={p.isEnding || undefined}
                tabIndex={p.isEnding ? -1 : undefined}
                aria-label={p.paused ? 'Play story' : 'Pause story'}
                disabled={p.disabled || p.isEnding}
                onClick={p.onPause}
              >
                <Icon name={p.paused ? 'play' : 'pause'} size={20} />
              </button>
            )}
            <div className="ft-settings-wrap" ref={settingsRef}>
              <button
                className="ft-icon-button"
                aria-label="Story settings"
                aria-expanded={settings}
                onClick={() => setSettings(!settings)}
              >
                <Icon name="settings" size={21} />
              </button>
              {settings && (
                <div className="ft-settings-panel">
                  <span className="ft-settings-label">
                    {p.quiz ? 'Quiz settings' : 'Reading settings'}
                  </span>
                  {!p.quiz &&
                    toggle('Large text', largeText, () =>
                      setLargeText(!largeText),
                    )}
                  {toggle('Background music', p.music, p.onMusic)}
                  {toggle('Sound effects', p.effects, p.onEffects)}
                  {!p.quiz &&
                    toggle('Auto narration', p.autoNarration, p.onNarration)}
                  {!p.quiz && (
                    <div className="ft-mode-setting">
                      <span className="ft-mode-label">Story mode</span>
                      <div className="ft-mode-switch" aria-label="Story mode">
                        <button
                          className={!watch ? 'ft-active' : ''}
                          aria-pressed={!watch}
                          onClick={() => setWatch(false)}
                        >
                          Read
                        </button>
                        <button
                          className={watch ? 'ft-active' : ''}
                          aria-pressed={watch}
                          onClick={() => setWatch(true)}
                        >
                          Watch
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
            <button
              className="ft-icon-button ft-close-button"
              aria-label={p.quiz ? 'Exit quiz' : 'Exit story'}
              disabled={p.disabled}
              onClick={p.onExit}
            >
              <Icon name="close" size={22} />
            </button>
          </div>
        </header>
        {p.children({
          largeText,
          watch,
          pageNumber: p.index + 1,
          pageCount: p.total,
        })}
        {!p.quiz && (
          <footer className="ft-portrait-navigation">{!p.isEnding && pageControls}</footer>
        )}
        {p.rotate && (
          <div
            className="ft-rotate"
            role="dialog"
            aria-modal="true"
            aria-label="Rotate for Watch mode"
          >
            <h1>Turn your phone sideways</h1>
            <p>Watch mode plays in landscape. Rotate your phone to continue.</p>
            <button onClick={() => setWatch(false)}>Switch to Read mode</button>
            <button onClick={p.onExit}>Back to stories</button>
          </div>
        )}
      </section>
    </main>
  );
}

export function DesignScene(p: DesignSceneProps) {
  const scene = useRef<HTMLDivElement>(null);
  const illustration = useRef<HTMLDivElement>(null);
  const [showIncomingFrame, setShowIncomingFrame] = useState(!!p.incomingImage);
  useEffect(() => {
    if (!p.incomingImage) return;
    const video = illustration.current?.querySelector('video');
    if (!video) return;
    let active = true;
    let frame: number | undefined;
    let animationFrame: number | undefined;
    const revealVideo = () => {
      if ('requestVideoFrameCallback' in video) {
        frame = video.requestVideoFrameCallback(() => {
          if (active) setShowIncomingFrame(false);
        });
      } else {
        animationFrame = requestAnimationFrame(() => {
          if (active) setShowIncomingFrame(false);
        });
      }
    };
    video.addEventListener('playing', revealVideo);
    if (!video.paused) revealVideo();
    return () => {
      active = false;
      video.removeEventListener('playing', revealVideo);
      if (frame !== undefined) video.cancelVideoFrameCallback(frame);
      if (animationFrame !== undefined) cancelAnimationFrame(animationFrame);
    };
  }, [p.incomingImage]);
  useEffect(() => {
    const surface = illustration.current;
    const layout = scene.current;
    if (!surface || !layout) return;
    const updateHeight = () => {
      const bounds = surface.getBoundingClientRect();
      layout.style.setProperty(
        '--ft-visible-illustration-height',
        `${bounds.height}px`,
      );
      layout.style.setProperty(
        '--ft-landscape-content-height',
        `${Math.max(0, layout.clientHeight - Number.parseFloat(getComputedStyle(layout).paddingTop) - Number.parseFloat(getComputedStyle(layout).paddingBottom))}px`,
      );
      const shell = layout.closest<HTMLElement>('.ft-reader-shell');
      shell?.style.setProperty(
        '--ft-visible-illustration-top',
        `${bounds.top - shell.getBoundingClientRect().top}px`,
      );
      shell?.style.setProperty(
        '--ft-visible-illustration-right-gap',
        `${shell.getBoundingClientRect().right - bounds.right}px`,
      );
      shell?.style.setProperty(
        '--ft-visible-illustration-bottom',
        `${bounds.bottom - shell.getBoundingClientRect().top}px`,
      );
      shell?.style.setProperty(
        '--ft-visible-illustration-center-x',
        `${bounds.left + bounds.width / 2 - shell.getBoundingClientRect().left}px`,
      );
      const panel = layout.querySelector<HTMLElement>('.ft-story-copy');
      if (shell && panel) {
        shell.style.setProperty(
          '--ft-story-panel-bottom',
          `${panel.getBoundingClientRect().bottom - shell.getBoundingClientRect().top}px`,
        );
      }
    };
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(surface);
    observer.observe(layout);
    const panel = layout.querySelector<HTMLElement>('.ft-story-copy');
    if (panel) observer.observe(panel);
    return () => observer.disconnect();
  }, []);
  const clipId = `paper-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const turnPaths = useMemo(() => paperTurnPaths(!!p.backwards), [p.backwards]);
  const [folding, setFolding] = useState(
    !!(p.previousImage || p.previousVideo),
  );
  const finishTurn = useCallback(() => {
    setFolding(false);
    p.onTurnComplete?.();
  }, [p.onTurnComplete]);
  useEffect(() => {
    if (!folding) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finishTurn();
      return;
    }
    const timer = setTimeout(finishTurn, 1250);
    return () => clearTimeout(timer);
  }, [folding, finishTurn]);
  const viewport = useRef<HTMLDivElement>(null);
  const [scrollEdges, setScrollEdges] = useState({ top: false, bottom: false });
  useEffect(() => {
    const box = viewport.current;
    if (!box) return;
    const updateEdges = () => {
      const top = box.scrollTop > 1;
      const bottom = box.scrollHeight - box.clientHeight - box.scrollTop > 1;
      setScrollEdges((previous) =>
        previous.top === top && previous.bottom === bottom
          ? previous
          : { top, bottom },
      );
    };
    updateEdges();
    box.addEventListener('scroll', updateEdges, { passive: true });
    const observer = new ResizeObserver(updateEdges);
    observer.observe(box);
    if (box.firstElementChild) observer.observe(box.firstElementChild);
    return () => {
      box.removeEventListener('scroll', updateEdges);
      observer.disconnect();
    };
  }, [p.page.text, p.description, p.error, !!p.ending]);
  const word = useRef<HTMLElement>(null);
  const index = activeWord(p.page.timings, p.enabled ? p.position : -1);
  const parts = useMemo(
    () => textSegments(p.page.text, p.page.timings),
    [p.page.text, p.page.timings],
  );
  useEffect(() => {
    if (!p.enabled || index < 0 || !viewport.current || !word.current) return;
    const box = viewport.current.getBoundingClientRect();
    const active = word.current.getBoundingClientRect();
    if (active.top < box.top + 18 || active.bottom > box.bottom - 24)
      viewport.current.scrollTo({
        top:
          viewport.current.scrollTop + active.top - box.top - box.height * 0.25,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      });
  }, [index, p.enabled, p.largeText, p.watch]);
  return (
    <div
      ref={scene}
      className={`ft-story-layout ${p.watch && !p.ending ? 'ft-watch-mode' : ''}`}
    >
      <figure className="ft-illustration-card">
        <div ref={illustration} className="ft-illustration-surface">
          <div className="ft-media">{p.media}</div>
          {showIncomingFrame && p.incomingImage && (
            <img
              className="ft-incoming-frame"
              src={p.incomingImage}
              alt=""
              aria-hidden="true"
            />
          )}
          {folding && (p.previousImage || p.previousVideo) && (
            <>
              <svg
                width="0"
                height="0"
                aria-hidden="true"
                style={{ position: 'absolute' }}
              >
                <defs>
                  {(['sheet', 'curl'] as const).map((part) => (
                    <clipPath
                      key={part}
                      id={`${clipId}-${part}`}
                      clipPathUnits="objectBoundingBox"
                    >
                      <path d={turnPaths[part][0]}>
                        <animate
                          attributeName="d"
                          values={turnPaths[part].join(';')}
                          keyTimes="0;0.25;0.65;1"
                          calcMode="spline"
                          keySplines="0.42 0 1 1;0 0 1 1;0 0 0.58 1"
                          dur="1.1s"
                          fill="freeze"
                        />
                      </path>
                    </clipPath>
                  ))}
                </defs>
              </svg>
              <div
                style={
                  {
                    clipPath: `url(#${clipId}-sheet)`,
                    '--ft-curl-clip': `url(#${clipId}-curl)`,
                  } as React.CSSProperties
                }
                className={`ft-folding-sheet ${p.backwards ? 'ft-fold-backward' : 'ft-fold-forward'}`}
                onAnimationEnd={(event) => {
                  if (
                    event.animationName === 'ft-fold-forward' ||
                    event.animationName === 'ft-fold-backward'
                  )
                    finishTurn();
                }}
              >
                {p.previousImage ? (
                  <img
                    className="ft-scene-image"
                    src={p.previousImage}
                    alt=""
                  />
                ) : (
                  <video
                    className="ft-scene-image"
                    src={p.previousVideo?.url}
                    muted
                    playsInline
                    preload="auto"
                    aria-hidden="true"
                    onLoadedMetadata={(event) => {
                      event.currentTarget.currentTime =
                        p.previousVideo?.time ?? 0;
                    }}
                  />
                )}
              </div>
            </>
          )}
          {!p.ending && (
            <div className="ft-illustration-page-label">
              <span className="ft-page-current">{p.pageNumber}</span>
              <span className="ft-page-total"> / {p.pageCount}</span>
            </div>
          )}
        </div>
      </figure>
      <article
        className={`ft-story-copy ${p.largeText ? 'ft-large-text' : ''} ${p.ending ? 'ft-finish-panel' : ''} ${!p.ending && scrollEdges.top ? 'ft-more-above' : ''} ${!p.ending && scrollEdges.bottom ? 'ft-more-below' : ''}`}
        aria-label={
          p.page.kind === 'cover' ? 'Story description' : 'Narration text'
        }
      >
        {p.ending ?? (
          <div
            ref={viewport}
            className="ft-narration-scroll"
            tabIndex={0}
            aria-label={
              p.page.kind === 'cover'
                ? 'Scroll story description'
                : 'Scroll narration text'
            }
          >
            <div className="ft-narration-content">
              <div className="ft-story-text">
                {p.page.kind === 'cover'
                  ? (p.description ?? '')
                  : parts.map((part, i) =>
                      part.index >= 0 && part.index === index ? (
                        <mark key={i} ref={word}>
                          {part.text}
                        </mark>
                      ) : (
                        <React.Fragment key={i}>{part.text}</React.Fragment>
                      ),
                    )}
              </div>
              {p.error && (
                <p className="ft-playback-note">
                  {p.error} Tap Play if playback is blocked.
                </p>
              )}
            </div>
          </div>
        )}
      </article>
    </div>
  );
}

export function DesignEnding(p: EndingProps) {
  return (
    <div className="ft-finish-content">
      <div className="ft-finish-actions">
        <button className="ft-ending-replay" disabled={p.disabled} onClick={p.onReplay}>
          <Icon name="replay" size={22} />
          <span>Replay</span>
        </button>
        <button
          className="ft-quiz-button"
          disabled={p.disabled || !p.hasQuiz}
          onClick={p.onQuiz}
        >
          <Icon name="quiz" size={22} />
          <span>Take a Quiz</span>
        </button>
        <button className="ft-ending-share" disabled={p.disabled} onClick={p.onShare}>
          <Icon name="share" size={22} />
          <span>Share</span>
        </button>
      </div>
    </div>
  );
}
