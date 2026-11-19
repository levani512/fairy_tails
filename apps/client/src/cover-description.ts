import type { Manifest, Preview } from '../../../packages/shared/src';
import type { MetadataStore } from '../../../packages/asset-manager/src';

// Older downloaded manifests predate the cover-description field. Reuse
// the lobby metadata without delaying offline playback with a server request.
export async function withCachedDescription(
  manifest: Manifest,
  metadata: MetadataStore,
): Promise<Manifest> {
  if (manifest.description?.trim()) return manifest;
  for (const key of [
    `preview:${manifest.id}:${manifest.language}`,
    `catalog:${manifest.language}:home`,
  ]) {
    try {
      const raw = await metadata.get(key);
      if (!raw) continue;
      const saved = JSON.parse(raw) as Preview | Preview[];
      const preview = Array.isArray(saved)
        ? saved.find((story) => story.id === manifest.id)
        : saved;
      if (preview?.id === manifest.id && preview.description?.trim())
        return { ...manifest, description: preview.description };
    } catch {
      // Missing or damaged metadata must not prevent opening the story.
    }
  }
  return manifest;
}
