import { useReaderSettings } from './reader-settings';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { StoryDesignProps, EndingProps } from './StoryDesign.types';
import { Icon } from './StoryDesignIcons';
import './StoryDesign.css';

export { QuizDesign } from './QuizDesign.web';

export {
  captureTurningPage,
  DesignScene,
} from './features/reader/DesignScene.web';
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
      title.style.removeProperty('--ft-title-lines');
      const height = Number.parseFloat(
        getComputedStyle(title).getPropertyValue('--ft-title-fit-height'),
      );
      if (!height || !title.clientWidth) return;
      let size = Number.parseFloat(getComputedStyle(title).fontSize);
      while (
        size > 16 &&
        (title.scrollHeight > height || title.scrollWidth > title.clientWidth)
      ) {
        size = Math.max(16, size - 1);
        title.style.fontSize = size + 'px';
      }
      if (title.scrollHeight > height) {
        const lineHeight = Number.parseFloat(
          getComputedStyle(title).lineHeight,
        );
        title.style.setProperty(
          '--ft-title-lines',
          String(Math.max(1, Math.floor(height / lineHeight))),
        );
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(header);
    if (title.parentElement) observer.observe(title.parentElement);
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
            <span
              ref={titleRef}
              className="ft-story-header-title"
              title={p.title}
            >
              {p.title}
            </span>
          </div>
          {p.quiz || p.isEnding ? <div /> : pageControls}
          <div className="ft-utility-controls">
            {!p.quiz && (
              <button
                className={`ft-round-button ft-play-button ${!p.paused ? 'ft-is-playing' : ''}`}
                style={
                  p.isEnding
                    ? { visibility: 'hidden', pointerEvents: 'none' }
                    : undefined
                }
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
          <footer className="ft-portrait-navigation">
            {!p.isEnding && pageControls}
          </footer>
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

export function DesignEnding(p: EndingProps) {
  return (
    <div className="ft-finish-content">
      <div className="ft-finish-actions">
        <button
          className="ft-ending-replay"
          disabled={p.disabled}
          onClick={p.onReplay}
        >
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
        <button
          className="ft-ending-share"
          disabled={p.disabled}
          onClick={p.onShare}
        >
          <Icon name="share" size={22} />
          <span>Share</span>
        </button>
      </div>
    </div>
  );
}
