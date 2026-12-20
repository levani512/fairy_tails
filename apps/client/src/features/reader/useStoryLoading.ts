import { useEffect, useState } from 'react';
import {
  type Manifest,
  type Language,
} from '../../../../../packages/shared/src/index';
import { preload } from '../../../../../packages/asset-manager/src/index';
import { api } from '../../api';
import {
  ApiClient,
  ApiError,
} from '../../../../../packages/api-client/src/index';
import { downloads, metadata } from '../../storage';
import { withCachedDescription } from '../../cover-description';
import { loadReader } from '../../family-store';
import { assetStore } from '../../storageAdapter';
import { sendToUnity } from '../../../../../integrations/unity/bridge';

export type StoryParams = {
  id: string;
  language: Language;
  resume?: string;
  quiz?: string;
};
export function useStoryLoading({ id, language, resume, quiz }: StoryParams) {
  const [manifest, setManifest] = useState<Manifest>(),
    [index, setIndex] = useState(0),
    [error, setError] = useState(''),
    [attempt, setAttempt] = useState(0);
  const [progress, setProgress] = useState<number>();
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let releaseReading: (() => Promise<void>) | undefined;
    setError('');
    setProgress(undefined);
    setManifest(undefined);
    void (async () => {
      try {
        const client = new ApiClient(api.base, language, api.token);
        const { manifest: saved, downloaded } = await downloads.open(
          id,
          language,
          () => client.manifest(id),
        );
        if (!active) return;
        releaseReading = downloads.retainForReading(
          saved,
          !downloaded && quiz !== '1',
        );
        const m = await withCachedDescription(saved, metadata);
        const checkForUpdates = () => {
          if (!downloaded || !active) return;
          void client
            .preview(id)
            .then(async (preview) => {
              if (!active) return;
              // Fill old downloads' missing descriptions without restarting
              // playback or replacing the current story revision.
              setManifest((current) =>
                current && !current.description?.trim()
                  ? { ...current, description: preview.description }
                  : current,
              );
              await metadata.set(
                `preview:${id}:${language}`,
                JSON.stringify(preview),
              );
              await downloads.noteUpdate(id, language, preview.updatedAt);
              if (Date.parse(preview.updatedAt) > Date.parse(saved.updatedAt)) {
                const updated = await client.manifest(id, true);
                // Finish even if the reader leaves. Never replace this session's
                // manifest; DownloadManager publishes only a verified download.
                if (Date.parse(updated.updatedAt) > Date.parse(saved.updatedAt))
                  await downloads.updateSaved(updated);
              }
            })
            .catch(() => {
              /* Offline playback must not depend on this check. */
            });
        };
        if (quiz === '1') {
          if (m.cover)
            m.cover.url = await assetStore.resolve(m.cover, controller.signal);
          if (m.music)
            m.music.asset.url = await assetStore.resolve(
              m.music.asset,
              controller.signal,
            );
          if (active) {
            setManifest(m);
            checkForUpdates();
          }
          return;
        }
        const guest = resume === '1' ? await loadReader() : undefined;
        const start = Math.min(
          guest?.progress[`${id}:${language}`] ?? 0,
          m.pages.length - 1,
        );
        if (!downloaded) setProgress(0);
        const copy = await preload(
          m,
          start,
          assetStore,
          controller.signal,
          downloaded,
          (percent) => {
            if (active && !downloaded) setProgress(percent);
          },
        );
        if (active) {
          setIndex(start);
          setManifest(copy);
          checkForUpdates();
          sendToUnity({ version: 1, type: 'STORY_STARTED', storyId: id });
        }
      } catch (e) {
        controller.abort();
        if (active) {
          setError(String(e));
          sendToUnity({
            version: 1,
            type:
              e instanceof ApiError && e.code === 'SESSION_EXPIRED'
                ? 'SESSION_EXPIRED'
                : 'ERROR',
            code: e instanceof ApiError ? e.code : 'PLAYBACK_UNAVAILABLE',
          });
        }
      }
    })();
    return () => {
      active = false;
      controller.abort();
      void releaseReading?.().catch(() => {});
    };
  }, [id, language, resume, quiz, attempt]);

  return {
    manifest,
    index,
    setIndex,
    error,
    retry: () => setAttempt((a) => a + 1),
    progress,
  };
}
