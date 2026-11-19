import { ApiClient } from '../../../packages/api-client/src';
import { api } from './api';
import { downloads, metadata } from './storage';

export function refreshDownloadedStories() {
  return downloads.updateDownloaded(async (current) => {
    // Each saved language is checked independently of the lobby language.
    const client = new ApiClient(api.base, current.language, api.token);
    const preview = await client.preview(current.id);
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
