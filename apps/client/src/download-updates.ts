import { ApiClient } from '../../../packages/api-client/src';
import { api } from './api';
import { downloads, metadata } from './storage';
import type { Language, Preview } from '../../../packages/shared/src';

export function refreshDownloadedStories(language: Language, fresh: Preview[]) {
  const known = new Map(fresh.map((story) => [story.id, story]));
  return downloads.updateDownloaded(async (current) => {
    // Each saved language is checked independently of the lobby language.
    const client = new ApiClient(api.base, current.language, api.token);
    const listed =
      current.language === language ? known.get(current.id) : undefined;
    const preview = listed ?? (await client.preview(current.id));
    if (!listed)
      await metadata.set(
        `preview:${current.id}:${current.language}`,
        JSON.stringify(preview),
      );
    await downloads.noteUpdate(current.id, current.language, preview.updatedAt);
    if (Date.parse(preview.updatedAt) > Date.parse(current.updatedAt))
      return client.manifest(current.id, true);
    return undefined;
  });
}
