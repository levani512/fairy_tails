'use client';

import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useDocumentInfo, useForm, useFormFields } from '@payloadcms/ui';
import type { UIFieldClientComponent } from 'payload';
import { loadVoices, request } from './NarrationWorkflow';
import { currentNarrationTarget, narrationTargets } from '../bulk-narration';

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(new Error('Stopped.'));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort);
      resolve();
    }, ms);
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) abort();
  });

export const StoryNarration: UIFieldClientComponent = () => {
  const { id: storyId } = useDocumentInfo();
  const activeStory = useRef(storyId);
  activeStory.current = storyId;
  const form = useForm();
  const latestForm = useRef(form);
  latestForm.current = form;
  const language = useFormFields(([fields]) =>
    String(fields.defaultLanguage?.value ?? 'en'),
  );
  const currentLanguage = useRef(language);
  currentLanguage.current = language;
  const [voices, setVoices] = useState<{ voice_id: string; name: string }[]>(
    [],
  );
  const [configured, setConfigured] = useState(false),
    [voice, setVoice] = useState('');
  const [skipExisting, setSkipExisting] = useState(true);
  const [busy, setBusy] = useState(false),
    [progress, setProgress] = useState('');
  const [errors, setErrors] = useState<string[]>([]),
    [skipped, setSkipped] = useState<string[]>([]);
  const controller = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    loadVoices()
      .then((data) => {
        if (mounted.current) {
          setVoices(data.voices);
          setConfigured(data.configured);
        }
      })
      .catch((e) => {
        if (mounted.current) setErrors([e.message]);
      });
    return () => {
      mounted.current = false;
      controller.current?.abort();
    };
  }, []);
  const pages = () => latestForm.current.getDataByPath<any[]>('pages') ?? [];
  const assign = (index: number, values: Record<string, unknown>) => {
    const state = latestForm.current.getFields();
    const updates = Object.fromEntries(
      Object.entries(values).map(([key, value]) => {
        const path = `pages.${index}.defaultNarration.${key}`;
        return [path, { ...state[path], value }];
      }),
    );
    flushSync(() =>
      latestForm.current.dispatchFields({
        type: 'UPDATE_MANY',
        formState: updates,
      }),
    );
    latestForm.current.setModified(true);
  };
  async function run(mode: 'generate' | 'sync') {
    if (
      controller.current ||
      latestForm.current.disabled ||
      latestForm.current.initializing
    )
      return;
    const abort = new AbortController();
    controller.current = abort;
    const signal = abort.signal,
      sourceLanguage = language;
    const summaries: string[] = [];
    setBusy(true);
    setErrors([]);
    setSkipped([]);
    try {
      if (!storyId)
        throw new Error(
          'Save the story before running narration for all pages.',
        );
      const phases: ('generate' | 'sync')[] =
        mode === 'generate' ? ['generate', 'sync'] : ['sync'];
      for (const phase of phases) {
        if (signal.aborted || !mounted.current) break;
        let completed = 0,
          failed = 0;
        const selection = narrationTargets(pages(), phase, skipExisting);
        setSkipped((previous) => [
          ...previous,
          ...selection.skipped.map(
            (message) =>
              `${phase === 'generate' ? 'Generation' : 'Sync'}: ${message}`,
          ),
        ]);
        for (const [position, target] of selection.targets.entries()) {
          if (signal.aborted || !mounted.current) break;
          if (
            activeStory.current !== storyId ||
            currentLanguage.current !== sourceLanguage
          )
            throw new Error(
              'Default language changed. Stopped to avoid assigning narration to the wrong language.',
            );
          const message = `${position + 1}/${selection.targets.length} · ${target.label}`;
          try {
            const batch = {
              storyId,
              pageId: target.id,
              language: sourceLanguage,
              previousAudioId: target.audioId,
            };
            currentNarrationTarget(pages(), target);
            if (phase === 'generate') {
              setProgress(`Generating ${message}`);

              const result = await (
                await request(
                  'generate',
                  { text: target.text, voiceId: voice, batch },
                  signal,
                )
              ).json();
              if (!result.id)
                throw new Error('Could not save generated audio.');
              if (signal.aborted || !mounted.current) break;
              if (
                activeStory.current !== storyId ||
                currentLanguage.current !== sourceLanguage
              )
                throw new Error(
                  'Language changed. Audio is saved in Media but was not assigned.',
                );
              const index = currentNarrationTarget(pages(), target);
              assign(index, {
                voiceId: voice,
                narration: result.id,
                timings: [],
                syncState: null,
                durationMs: 0,
              });
            } else {
              setProgress(`Waiting for audio · ${message}`);
              const deadline = Date.now() + 180000;
              while (true) {
                const response = await fetch(
                  `/api/media/${encodeURIComponent(target.audioId)}?depth=0`,
                  { signal, cache: 'no-store' },
                );
                if (!response.ok)
                  throw new Error('Could not read narration audio.');
                const media = await response.json();
                if (media.processing === 'error')
                  throw new Error(
                    'Audio processing failed. Check Media record ' +
                      target.audioId +
                      '.',
                  );
                if (media.processing === 'ready' && media.durationMs > 0) break;
                if (Date.now() >= deadline)
                  throw new Error(
                    'Audio is still processing. Check the media processor and try Sync all again.',
                  );
                await sleep(1500, signal);
              }
              if (
                activeStory.current !== storyId ||
                currentLanguage.current !== sourceLanguage
              )
                throw new Error('Default language changed.');
              currentNarrationTarget(pages(), target);
              setProgress(`Syncing ${message}`);
              const result = await (
                await request(
                  'sync',
                  { text: target.text, audioId: target.audioId, batch },
                  signal,
                )
              ).json();
              if (signal.aborted || !mounted.current) break;
              if (
                activeStory.current !== storyId ||
                currentLanguage.current !== sourceLanguage
              )
                throw new Error('Default language changed.');
              const index = currentNarrationTarget(pages(), target);
              assign(index, {
                timings: result.timings,
                durationMs: result.durationMs,
                syncState: result.syncState,
              });
            }
            completed++;
          } catch (e) {
            if (signal.aborted || !mounted.current) break;
            if (
              e instanceof Error &&
              /quota|insufficient credits|exceeds your API key/i.test(e.message)
            )
              throw new Error(target.label + ' — ' + e.message);
            failed++;
            setErrors((previous) => [
              ...previous,
              `${target.label}: ${e instanceof Error ? e.message : 'Request failed.'}`,
            ]);
          }
        }
        summaries.push(
          `${completed} page${completed === 1 ? '' : 's'} ${phase === 'generate' ? 'generated' : 'synced'}, ${failed} failed, ${selection.skipped.length} skipped`,
        );
      }
      if (mounted.current)
        setProgress(
          `${signal.aborted ? 'Stopped' : 'Finished'}: ${summaries.join('; ')}. Save the story to keep changes.`,
        );
    } catch (e) {
      if (mounted.current) {
        setErrors((previous) => [
          ...previous,
          e instanceof Error ? e.message : 'Request failed.',
        ]);
        setProgress('Stopped. Save the story to keep completed changes.');
      }
    } finally {
      controller.current = null;
      if (mounted.current) setBusy(false);
    }
  }
  return (
    <section
      className="narration-workflow"
      style={{
        border: '1px solid var(--theme-elevation-200)',
        borderRadius: 8,
        padding: 18,
        marginBottom: 24,
      }}
    >
      <h3 style={{ marginTop: 0 }}>Narration for all pages</h3>
      <p>
        Default language: {language.toUpperCase()}. Uses each page’s narration
        text. Cover and ending voice-overs are managed separately.
      </p>
      <div
        style={{
          display: 'flex',
          alignItems: 'end',
          gap: 14,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <label htmlFor="story-bulk-voice">Voice actor</label>
          <select
            id="story-bulk-voice"
            value={voice}
            disabled={busy || !configured}
            onChange={(e) => setVoice(e.target.value)}
            style={{
              display: 'block',
              minWidth: 220,
              maxWidth: '100%',
              height: 40,
            }}
          >
            <option value="">
              {configured
                ? 'Choose a voice'
                : 'ElevenLabs not configured / loading'}
            </option>
            {voices.map((v) => (
              <option key={v.voice_id} value={v.voice_id}>
                {v.name}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          disabled={busy || !voice || !configured}
          onClick={() => run('generate')}
          style={{ height: 40, padding: '8px 14px' }}
        >
          Generate and sync all pages
        </button>
        <button
          type="button"
          disabled={busy || !configured}
          onClick={() => run('sync')}
          style={{ height: 40, padding: '8px 14px' }}
        >
          Sync audio with text for all
        </button>
        {busy && (
          <button
            type="button"
            onClick={() => controller.current?.abort()}
            style={{ height: 40 }}
          >
            Stop
          </button>
        )}
      </div>
      <label style={{ display: 'block', marginTop: 14 }}>
        <input
          type="checkbox"
          checked={skipExisting}
          disabled={busy}
          onChange={(e) => setSkipExisting(e.target.checked)}
        />{' '}
        Skip pages that already have narration audio
      </label>
      <p>
        After generation, all pages with narration audio are synced
        automatically. Generation and syncing use ElevenLabs credits. Uncheck
        “Skip” to replace selected page audio. Save after each batch; existing
        recordings remain in Media.
      </p>
      {busy && <p>Keep this editor open while processing.</p>}
      {progress && <p role="status">{progress}</p>}
      {errors.map((error, i) => (
        <p key={i} role="alert">
          {error}
        </p>
      ))}
      {!!skipped.length && (
        <details>
          <summary>{skipped.length} skipped pages</summary>
          {skipped.map((text, i) => (
            <p key={i}>{text}</p>
          ))}
        </details>
      )}
    </section>
  );
};
