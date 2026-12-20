import type { AssetStore } from '../../../packages/asset-manager/src/index';
import type { Asset } from '../../../packages/shared/src/index';
import { sha256 } from '@noble/hashes/sha2.js';
import { lanCache } from './lan-cache.web';
const cache = async () =>
  typeof caches === 'undefined'
    ? lanCache
    : caches.open('fairytails-assets-v1');
const key = (a: Pick<Asset, 'hash'>) => `${location.origin}/__asset/${a.hash}`;
const blobs = new Map<string, string>();
export async function verifiedBytes(a: Asset, r: Response | undefined) {
  if (!r) return;
  const b = await r.arrayBuffer();
  if (
    b.byteLength === a.bytes &&
    Array.from(
      crypto.subtle
        ? new Uint8Array(await crypto.subtle.digest('SHA-256', b))
        : sha256(new Uint8Array(b)),
    )
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('') === a.hash
  )
    return b;
}
function asResponse(a: Asset, bytes: ArrayBuffer) {
  return new Response(bytes, { headers: { 'Content-Type': a.mime } });
}
export function objectURL(blob: Blob, lifetime: AbortSignal) {
  if (lifetime.aborted) throw new Error('Loading cancelled');
  const url = URL.createObjectURL(blob);
  lifetime.addEventListener('abort', () => URL.revokeObjectURL(url), {
    once: true,
  });
  return url;
}
async function fetchAndStore(a: Asset, signal?: AbortSignal) {
  const response = await fetch(a.url, { signal });
  if (!response.ok) throw new Error(`Media unavailable (${response.status})`);
  const bytes = await verifiedBytes(a, response);
  if (!bytes) throw new Error('Media integrity check failed');
  await (await cache()).put(key(a), asResponse(a, bytes));
  return bytes;
}
export const assetStore: AssetStore = {
  async has(a) {
    return !!(await verifiedBytes(a, await (await cache()).match(key(a))));
  },
  async put(a, signal) {
    await fetchAndStore(a, signal);
  },
  async prepare(a, lifetime) {
    const local = await verifiedBytes(a, await (await cache()).match(key(a)));
    const bytes = local ?? (await fetchAndStore(a, lifetime));
    return objectURL(new Blob([bytes], { type: a.mime }), lifetime);
  },
  async resolve(a, lifetime) {
    const r = await (await cache()).match(key(a));
    if (!r) return a.url;
    if (lifetime) return objectURL(await r.blob(), lifetime);
    let url = blobs.get(a.hash);
    if (!url) {
      url = URL.createObjectURL(await r.blob());
      blobs.set(a.hash, url);
    }
    return url;
  },
  async remove(a) {
    await (await cache()).delete(key(a));
    const b = blobs.get(a.hash);
    if (b) URL.revokeObjectURL(b);
    blobs.delete(a.hash);
  },
};
