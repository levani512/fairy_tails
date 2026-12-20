import { useEffect, useState } from 'react';
import type {
  Preview,
  Language,
} from '../../../../../packages/shared/src/index';
import { api } from '../../api';
import { assetsOf } from '../../../../../packages/shared/src';
import type { DownloadRecord } from '../../../../../packages/asset-manager/src';
import { downloads, metadata } from '../../storage';
import { assetStore } from '../../storageAdapter';

export function useDownloads(
  language: Language,
  onDetails: (story: Preview) => void,
  onLocked: () => void,
) {
  const [states, setStates] = useState<Record<string, string>>({}),
    [downloadError, setDownloadError] = useState('');
  const [liveDownloads, setLiveDownloads] = useState<
    Record<string, DownloadRecord>
  >({});
  useEffect(
    () =>
      downloads.subscribe((record) => {
        setLiveDownloads((old) => ({
          ...old,
          [downloads.key(record.manifest.id, record.manifest.language)]: record,
        }));
      }),
    [],
  );
  const downloadStatus = (id: string) =>
    liveDownloads[downloads.key(id, language)]?.state ?? states[id] ?? '';
  const downloadPercent = (id: string) => {
    const record = liveDownloads[downloads.key(id, language)];
    return record
      ? Math.floor(
          (record.completed / Math.max(1, assetsOf(record.manifest).length)) *
            100,
        )
      : 0;
  };
  const download = async (story: Preview) => {
    if (downloadStatus(story.id) === 'downloaded') {
      onDetails(story);
      return;
    }
    if (story.locked) {
      onLocked();
      return;
    }
    setDownloadError('');
    try {
      const local = await downloads.status(story.id, language, story.updatedAt);
      if (
        local?.state === 'downloaded' &&
        downloadStatus(story.id) !== 'error'
      ) {
        setStates((old) => ({ ...old, [story.id]: 'downloaded' }));
        onDetails(story);
        return;
      }
      api.language = language;
      const m = await api.manifest(story.id, true);
      await metadata.set(
        `preview:${story.id}:${language}`,
        JSON.stringify(story),
      );
      if (!(await assetStore.has(story.cover)))
        await assetStore.put(story.cover);
      if (
        story.thumbnail &&
        story.thumbnail.hash !== story.cover.hash &&
        !(await assetStore.has(story.thumbnail))
      )
        await assetStore.put(story.thumbnail);
      // The existing subscription reports foreground and background transfers.
      await downloads.download(m);
    } catch (e) {
      setDownloadError(String(e));
    }
  };

  const removeDownload = (id: string) => {
    setDownloadError('');
    void downloads
      .remove(id, language)
      .catch((e) => setDownloadError(String(e)));
  };
  return {
    downloadError,
    setDownloadError,
    downloadStatus,
    downloadPercent,
    download,
    removeDownload,
    setStates,
  };
}
export type DownloadControls = ReturnType<typeof useDownloads>;
