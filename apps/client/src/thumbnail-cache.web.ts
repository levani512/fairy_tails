import type { Asset } from '../../../packages/shared/src';
import { assetStore, objectURL, verifiedBytes } from './storageAdapter.web';

// Preview links expire. Persist only small, verified images under their content
// hashes, independently of the reader's saved books and temporary page files.
const name = 'fairytails-thumbnails-v1';
const pending = new Map<string, Promise<Blob>>();
const maxEntries = 32;

async function loadImage(asset: Asset, cache: Cache) {
  const key = `${location.origin}/__thumbnail/${asset.hash}`;
  const cached = await verifiedBytes(
    asset,
    await cache.match(key).catch(() => undefined),
  );
  if (cached) return new Blob([cached], { type: asset.mime });
  const response = await fetch(asset.url);
  if (!response.ok) throw new Error('Thumbnail unavailable');
  const bytes = await verifiedBytes(asset, response);
  if (!bytes) throw new Error('Thumbnail verification failed');
  const image = new Blob([bytes], { type: asset.mime });
  try {
    await cache.put(key, new Response(image));
    const keys = await cache.keys();
    await Promise.all(
      keys
        .slice(0, Math.max(0, keys.length - maxEntries))
        .map((entry) => cache.delete(entry)),
    );
  } catch {
    // A full or unavailable browser cache must not hide the current image.
  }
  return image;
}

export async function thumbnailURL(asset: Asset, lifetime: AbortSignal) {
  const local = await assetStore
    .resolve(asset, lifetime)
    .catch(() => asset.url);
  if (
    local !== asset.url ||
    lifetime.aborted ||
    typeof caches === 'undefined' ||
    asset.bytes > 1024 * 1024 ||
    !/^[a-f0-9]{64}$/.test(asset.hash)
  )
    return local;
  const cache = await caches.open(name).catch(() => undefined);
  if (!cache || lifetime.aborted) return asset.url;
  const request =
    pending.get(asset.hash) ??
    loadImage(asset, cache).finally(() => {
      pending.delete(asset.hash);
    });
  pending.set(asset.hash, request);
  const blob = await request;
  return objectURL(blob, lifetime);
}
