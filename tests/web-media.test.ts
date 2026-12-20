import { createHash } from 'node:crypto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { thumbnailURL } from '../apps/client/src/thumbnail-cache.web';
import { assetStore } from '../apps/client/src/storageAdapter.web';
import { manifest } from './fixtures';

const content = 'test';
const asset = {
  ...manifest.pages[0].illustration,
  hash: createHash('sha256').update(content).digest('hex'),
};
const files = new Map<string, Response>();
const request = vi.fn(async () => new Response(content));
const match = vi.fn(async (key: string) => files.get(key)?.clone());

beforeEach(() => {
  files.clear();
  vi.clearAllMocks();
  vi.stubGlobal('location', { origin: 'http://localhost:8081' });
  vi.stubGlobal('fetch', request);
  vi.stubGlobal('caches', {
    open: async () => ({
      match,
      put: async (key: string, value: Response) => {
        files.set(key, value);
      },
      keys: async () => [...files.keys()],
      delete: async (key: string) => files.delete(key),
    }),
  });
});
afterEach(() => vi.unstubAllGlobals());

it('can still use the original image when the browser denies access to storage', async () => {
  vi.stubGlobal('caches', {
    open: async () => {
      throw new Error('Storage disabled');
    },
  });
  expect(await thumbnailURL(asset, new AbortController().signal)).toBe(
    asset.url,
  );
  expect(request).not.toHaveBeenCalled();
});

it('shares identical card images, including after a signed preview URL changes', async () => {
  const lifetime = new AbortController();
  const second = { ...asset, url: 'https://example.test/other-ticket' };
  const urls = await Promise.all(
    [asset, second].map((a) => thumbnailURL(a, lifetime.signal)),
  );
  expect(urls.every((url) => url.startsWith('blob:'))).toBe(true);
  await thumbnailURL(second, lifetime.signal);
  expect(request).toHaveBeenCalledOnce();
  expect(files.size).toBe(1);
  expect([...files.keys()][0]).not.toContain('ticket');
  lifetime.abort();
});

it('replaces corrupt cached art and bounds the thumbnail cache independently of downloads', async () => {
  const lifetime = new AbortController();
  const key = location.origin + '/__thumbnail/' + asset.hash;
  for (let n = 0; n < 32; n++) files.set('old-' + n, new Response('old'));
  files.set(key, new Response('bad!'));
  await thumbnailURL(asset, lifetime.signal);
  expect(request).toHaveBeenCalledOnce();
  expect(await files.get(key)!.text()).toBe(content);
  expect(files.size).toBe(32);
  lifetime.abort();
});

it('verifies each page buffer once and reuses it without a second cache read', async () => {
  const lifetime = new AbortController();
  const first = await assetStore.prepare!(asset, lifetime.signal);
  expect(first).toMatch(/^blob:/);
  expect(match).toHaveBeenCalledTimes(1);
  await assetStore.prepare!(asset, lifetime.signal);
  expect(match).toHaveBeenCalledTimes(2);
  expect(request).toHaveBeenCalledOnce();
  lifetime.abort();
});

it('rejects corrupt media before persistence and rendering', async () => {
  const lifetime = new AbortController();
  request.mockResolvedValueOnce(new Response('bad!'));
  await expect(assetStore.prepare!(asset, lifetime.signal)).rejects.toThrow(
    /integrity/,
  );
  expect(files.size).toBe(0);
  lifetime.abort();
});
