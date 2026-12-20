import { useEffect, useState } from 'react';
import type { Language } from '../../../../../packages/shared/src/index';
import { api } from '../../api';
import { assetStore } from '../../storageAdapter';
import type { Preview } from '../../../../../packages/shared/src/index';

export function useQuizThumbnail(storyId: string, language: Language) {
  const [thumbnailUrl, setThumbnailUrl] = useState<string>();
  useEffect(() => {
    let active = true;
    setThumbnailUrl(undefined);
    void api
      .get<Preview>(`/stories/${encodeURIComponent(storyId)}/preview`, {
        language,
      })
      .then(async (preview) => {
        const url = await assetStore.resolve(
          preview.thumbnail ?? preview.cover,
        );
        if (active) setThumbnailUrl(url);
      })
      .catch(() => {
        /* The downloaded cover remains available offline. */
      });
    return () => {
      active = false;
    };
  }, [storyId, language]);

  return thumbnailUrl;
}
