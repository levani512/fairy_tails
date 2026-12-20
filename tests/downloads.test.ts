import { describe, it, expect, vi } from 'vitest';
import {
  DownloadManager,
  preload,
  prioritizedAssets,
  type AssetStore,
} from '../packages/asset-manager/src/index';
import { manifest } from './fixtures';
function setup() {
  const bytes = new Set<string>(),
    meta = new Map<string, string>();
  const store: AssetStore = {
    has: async (a) => bytes.has(a.hash),
    put: async (a) => {
      bytes.add(a.hash);
    },
    resolve: async (a) => (bytes.has(a.hash) ? 'local:' + a.hash : a.url),
    remove: async (a) => {
      bytes.delete(a.hash);
    },
  };
  const manager = new DownloadManager(store, {
    get: async (k) => meta.get(k) ?? null,
    set: async (k, v) => {
      meta.set(k, v);
    },
    remove: async (k) => {
      meta.delete(k);
    },
  });
  return { manager, store, bytes, meta };
}
describe('story preload', () => {
  const page = manifest.pages[0];
  const media = (hash: string) => ({
    ...page.illustration,
    hash,
    id: hash,
    url: 'https://test.invalid/' + hash,
  });
  const story = {
    ...manifest,
    cover: media('cover'),
    music: {
      asset: media('music'),
      loop: true,
      duck: true,
      volume: 0.2,
      fadeMs: 0,
    },
    pages: [
      { ...page, illustration: media('cover'), narration: media('one') },
      {
        ...page,
        id: 'last',
        illustration: media('last'),
        video: media('video'),
        poster: media('poster'),
        narration: media('two'),
        effects: [
          { asset: media('effect'), atMs: 0, volume: 1, animation: false },
        ],
      },
    ],
  };

  it('waits for the last sound and resolves every occurrence before playing', async () => {
    const { store, bytes } = setup();
    const { signal } = new AbortController();
    let release!: () => void;
    const gate = new Promise<void>((done) => {
      release = done;
    });
    const put = vi.fn(async (a: typeof page.illustration) => {
      if (a.hash === 'effect') await gate;
      bytes.add(a.hash);
    });
    store.put = put;
    const progress: number[] = [];
    const ready = preload(story, 1, store, signal, false, (n) =>
      progress.push(n),
    );
    await vi.waitFor(() => expect(bytes.size).toBe(7));
    expect(progress.at(-1)).toBeLessThan(100);
    release();
    const result = await ready;
    expect(put).toHaveBeenCalledTimes(8);
    expect(result.cover?.url).toBe('local:cover');
    expect(result.pages[0].illustration.url).toBe('local:cover');
    expect(result.pages[1].video?.url).toBe('local:video');
    expect(result.pages[1].poster?.url).toBe('local:poster');
    expect(result.pages[1].narration?.url).toBe('local:two');
    expect(result.pages[1].effects[0].asset.url).toBe('local:effect');
    expect(result.music?.asset.url).toBe('local:music');
    expect(story.cover.url).toMatch(/^https:/);
    expect(progress.at(-1)).toBe(100);
    expect(progress).toEqual([...progress].sort((a, b) => a - b));
  });

  it('uses verified offline files without another scan or network request', async () => {
    const { store, manager } = setup();
    await manager.download(story);
    const opened = await manager.open(story.id, story.language, async () => {
      throw new Error('Offline');
    });
    store.has = store.put = vi.fn(() => {
      throw new Error('Unexpected IO');
    });
    const result = await preload(
      opened.manifest,
      0,
      store,
      new AbortController().signal,
      opened.downloaded,
      vi.fn(),
    );
    expect(result.pages[1].illustration.url).toBe('local:last');
  });

  it('stops on cancellation and reuses completed media on retry', async () => {
    const { store, bytes } = setup();
    const controller = new AbortController();
    await expect(
      preload(story, 0, store, controller.signal, false, () =>
        controller.abort(),
      ),
    ).rejects.toThrow('cancelled');
    const alreadySaved = new Set(bytes);
    expect(alreadySaved.size).toBeGreaterThan(0);
    const put = vi.spyOn(store, 'put');
    await preload(
      story,
      0,
      store,
      new AbortController().signal,
      false,
      vi.fn(),
    );
    expect(put.mock.calls.some(([a]) => alreadySaved.has(a.hash))).toBe(false);
    expect(bytes.size).toBe(8);
  });
});
describe('offline storage', () => {
  it('persists the manifest at start and finish while reporting each file in memory', async () => {
    const { manager, store } = setup();
    const book = structuredClone(manifest);
    book.pages[0].illustration.hash = 'other';
    const writes = vi.spyOn(manager.metadata, 'set');
    const completed: number[] = [];
    await manager.download(book, (record) => completed.push(record.completed));
    expect(completed).toEqual([0, 1, 2, 2]);
    expect(
      writes.mock.calls.filter(([key]) => key === 'download:s:en'),
    ).toHaveLength(2);
    const checks = vi.spyOn(store, 'has');
    await manager.download({ ...book, id: 'shared' });
    expect(checks).toHaveBeenCalledTimes(2);
  });
  it('uses one verification and resolution pass when supported and retries just the failed file', async () => {
    const { store } = setup();
    const book = structuredClone(manifest);
    book.pages[0].illustration.hash = 'picture';
    let retry = true;
    const prepare = vi.fn<NonNullable<AssetStore['prepare']>>(async (asset) => {
      if (retry && asset.hash === 'picture') {
        retry = false;
        throw new Error('Media unavailable (503)');
      }
      return 'local:' + asset.hash;
    });
    const has = vi.spyOn(store, 'has');
    const resolve = vi.spyOn(store, 'resolve');
    store.prepare = prepare;
    const result = await preload(
      book,
      0,
      store,
      new AbortController().signal,
      false,
      vi.fn(),
    );
    expect(result.pages[0].illustration.url).toBe('local:picture');
    expect(prepare.mock.calls.map(([a]) => a.hash)).toEqual([
      'picture',
      'a'.repeat(64),
      'picture',
    ]);
    expect(has).not.toHaveBeenCalled();
    expect(resolve).not.toHaveBeenCalled();
  });
  it('does not repeatedly fetch a denied asset', async () => {
    const { store } = setup();
    const put = vi.fn(async () => {
      throw new Error('Media unavailable (403)');
    });
    store.put = put;
    await expect(
      preload(manifest, 0, store, new AbortController().signal, false, vi.fn()),
    ).rejects.toThrow('403');
    expect(put).toHaveBeenCalledOnce();
  });
  it('reads badges and cached quiz metadata without scanning files, then verifies at playback', async () => {
    const { manager, store, bytes } = setup();
    await manager.download(manifest);
    const checks = vi.spyOn(store, 'has');
    expect((await manager.status('s', 'en'))?.state).toBe('downloaded');
    expect(await manager.savedManifest('s', 'en')).toEqual(manifest);
    expect(checks).not.toHaveBeenCalled();
    bytes.clear();
    expect(await manager.playable('s', 'en')).toBeNull();
    expect(checks).toHaveBeenCalled();
  });
  it('queues removal during another download and skips a stale update after removal', async () => {
    const { manager } = setup();
    await manager.download(manifest);
    const download = manager.download({ ...manifest, id: 'other' });
    const removal = manager.remove('s', 'en');
    const stale = manager.updateSaved({
      ...manifest,
      updatedAt: '2026-12-01T00:00:00.000Z',
    });
    await Promise.all([download, removal, stale]);
    expect(await manager.status('s', 'en')).toBeNull();
    expect(await manager.playable('other', 'en')).toBeTruthy();
  });
  it('evicts least recently read temporary media across restarts without touching saved or active files', async () => {
    const { manager, store, bytes } = setup();
    await manager.download(manifest);
    const temp = new DownloadManager(store, manager.metadata, 8);
    const reading = (manager: DownloadManager, hash: string) => {
      const book = structuredClone(manifest);
      book.pages[0].illustration.hash = hash;
      bytes.add(hash);
      return manager.retainForReading(book, true);
    };
    await reading(temp, 'first')();
    await reading(temp, 'second')();
    await reading(temp, 'first')();
    const restarted = new DownloadManager(store, manager.metadata, 8);
    const release = reading(restarted, 'second');
    await reading(restarted, 'third')();
    expect(bytes.has('first')).toBe(false);
    // A fourth file pushes even the active second file outside the byte budget.
    await reading(restarted, 'fourth')();
    expect(bytes.has('second')).toBe(true);
    await release();
    expect(bytes.has('third')).toBe(false);
    expect(bytes.has('second')).toBe(true);
    expect(bytes.has('fourth')).toBe(true);
    expect(await restarted.playable('s', 'en')).toBeTruthy();
  });
  it('publishes background progress, replays it on lobby return, and reports completion and removal', async () => {
    const { manager } = setup();
    const changes: { state: string; completed: number }[] = [];
    const unsubscribe = manager.subscribe((record) =>
      changes.push({ state: record.state, completed: record.completed }),
    );
    await manager.download(manifest);
    expect(changes[0]).toEqual({ state: 'downloading', completed: 0 });
    expect(
      changes.some(
        (record) => record.state === 'downloading' && record.completed > 0,
      ),
    ).toBe(true);
    expect(changes.at(-1)?.state).toBe('downloaded');
    unsubscribe();
    const returningLobby = vi.fn();
    manager.subscribe(returningLobby);
    expect(returningLobby.mock.calls[0][0].state).toBe('downloaded');
    const beforeRemoval = changes.length;
    await manager.remove('s', 'en');
    expect(returningLobby.mock.calls.at(-1)![0].state).toBe('not-downloaded');
    expect(changes).toHaveLength(beforeRemoval);
  });
  it('scans all saved languages, skips unchanged stories, and continues after a failed check', async () => {
    const { manager } = setup();
    await manager.download(manifest);
    await manager.download({ ...manifest, id: 'unchanged' });
    await manager.download({ ...manifest, language: 'es' });
    const check = vi.fn(async (current) => {
      if (current.id === 's' && current.language === 'en')
        throw new Error('Offline');
      if (current.id === 'unchanged') return undefined;
      return { ...current, updatedAt: '2026-11-18T00:00:00.000Z' };
    });
    const scan = manager.updateDownloaded(check);
    expect(manager.updateDownloaded(check)).toBe(scan);
    await scan;
    expect(check).toHaveBeenCalledTimes(3);
    expect((await manager.playable('s', 'en'))?.updatedAt).toBe(
      manifest.updatedAt,
    );
    expect((await manager.playable('s', 'es'))?.updatedAt).toBe(
      '2026-11-18T00:00:00.000Z',
    );
    expect((await manager.playable('unchanged', 'en'))?.updatedAt).toBe(
      manifest.updatedAt,
    );
  });

  it('does not recreate a download removed while checking for updates', async () => {
    const { manager } = setup();
    await manager.download(manifest);
    await manager.updateDownloaded(async (current) => {
      await manager.remove(current.id, current.language);
      return { ...current, updatedAt: '2026-11-18T00:00:00.000Z' };
    });
    expect(await manager.inspect('s', 'en')).toBeNull();
  });
  it('keeps active reading assets through an update and opens the new revision next time', async () => {
    const { manager, store, bytes } = setup();
    await manager.download(manifest);
    const reading = (await manager.open('s', 'en', async () => manifest))
      .manifest;
    const release = manager.retainForReading(reading);
    const updated = structuredClone(manifest);
    updated.updatedAt = '2026-11-18T00:00:00.000Z';
    updated.pages[0].illustration.hash = 'new-illustration';
    updated.pages[0].narration!.hash = 'new-narration';
    const put = store.put;
    let continueDownload!: () => void;
    let started!: () => void;
    const downloading = new Promise<void>((resolve) => {
      started = resolve;
    });
    const gate = new Promise<void>((resolve) => {
      continueDownload = resolve;
    });
    store.put = async (asset) => {
      started();
      await gate;
      await put(asset);
    };
    const task = manager.download(updated);
    await downloading;
    expect((await manager.playable('s', 'en'))?.updatedAt).toBe(
      manifest.updatedAt,
    );
    continueDownload();
    await task;
    expect(reading.updatedAt).toBe(manifest.updatedAt);
    expect(bytes.has(manifest.pages[0].illustration.hash)).toBe(true);
    expect(
      (await manager.open('s', 'en', async () => manifest)).manifest.updatedAt,
    ).toBe(updated.updatedAt);
    await release();
    expect(bytes.has(manifest.pages[0].illustration.hash)).toBe(false);
    expect(bytes.has('new-illustration')).toBe(true);
  });
  it('opens downloaded stories without contacting the server, including when an update is available', async () => {
    const { manager } = setup();
    await manager.download(manifest);
    const fetchManifest = vi.fn(async () => {
      throw new Error('Offline');
    });
    expect((await manager.open('s', 'en', fetchManifest)).downloaded).toBe(
      true,
    );
    expect(fetchManifest).not.toHaveBeenCalled();
    await manager.noteUpdate('s', 'en', '2026-11-18T00:00:00.000Z');
    expect((await manager.inspect('s', 'en'))?.state).toBe('update-available');
    expect(
      (await manager.open('s', 'en', fetchManifest)).manifest.updatedAt,
    ).toBe(manifest.updatedAt);
    expect(fetchManifest).not.toHaveBeenCalled();
  });
  it('loads from the server when downloaded files are missing', async () => {
    const { manager, bytes } = setup();
    await manager.download(manifest);
    bytes.clear();
    const fetchManifest = vi.fn(async () => manifest);
    expect((await manager.open('s', 'en', fetchManifest)).downloaded).toBe(
      false,
    );
    expect(fetchManifest).toHaveBeenCalledOnce();
  });
  it('keeps a verified previous revision playable when its update fails', async () => {
    const { manager, store } = setup();
    await manager.download(manifest);
    const updated = structuredClone(manifest);
    updated.updatedAt = '2026-11-08T00:00:00.000Z';
    updated.pages[0].illustration = {
      ...updated.pages[0].illustration,
      hash: 'new-content',
    };
    updated.pages[0].narration!.hash = 'new-audio';
    store.put = async () => {
      throw new Error('Connection lost');
    };
    await expect(manager.download(updated)).rejects.toThrow();
    // Even an empty temporary cache budget must protect the rollback copy.
    const restarted = new DownloadManager(store, manager.metadata, 0);
    await restarted.retainForReading(manifest, true)();
    expect((await restarted.savedManifest('s', 'en'))?.updatedAt).toBe(
      manifest.updatedAt,
    );
    expect((await manager.playable('s', 'en'))?.updatedAt).toBe(
      '2026-11-07T00:00:00.000Z',
    );
  });
  it('verifies all bytes before marking complete and survives restart', async () => {
    const { manager, store } = setup();
    await manager.download(manifest);
    expect((await manager.inspect('s', 'en'))?.state).toBe('downloaded');
    const restart = new DownloadManager(store, manager.metadata);
    expect(await restart.playable('s', 'en')).not.toBeNull();
  });
  it('detects eviction and timestamp changes', async () => {
    const { manager, bytes } = setup();
    await manager.download(manifest);
    expect(
      (await manager.inspect('s', 'en', '2026-11-08T00:00:00.000Z'))?.state,
    ).toBe('update-available');
    bytes.clear();
    expect((await manager.inspect('s', 'en'))?.state).toBe('error');
    expect(await manager.playable('s', 'en')).toBeNull();
  });
  it('records interrupted downloads and retries', async () => {
    const { manager, store } = setup();
    const put = store.put;
    store.put = async () => {
      throw new Error('Connection lost');
    };
    await expect(manager.download(manifest)).rejects.toThrow();
    expect((await manager.inspect('s', 'en'))?.state).toBe('error');
    store.put = put;
    await manager.download(manifest);
    expect((await manager.inspect('s', 'en'))?.state).toBe('downloaded');
  });
  it('never considers an interrupted persisted operation complete', async () => {
    const { manager, meta } = setup();
    meta.set(
      manager.key('s', 'en'),
      JSON.stringify({ manifest, state: 'downloading', completed: 0 }),
    );
    expect((await manager.inspect('s', 'en'))?.state).toBe('error');
  });
  it('isolates languages and removes manifest availability', async () => {
    const { manager } = setup();
    await manager.download(manifest);
    expect(await manager.inspect('s', 'es')).toBeNull();
    await manager.remove('s', 'en');
    expect(await manager.playable('s', 'en')).toBeNull();
  });
  it('denies expired premium offline licenses', async () => {
    const { manager } = setup();
    await manager.download({
      ...manifest,
      access: 'premium',
      offlineUntil: '2020-01-01T00:00:00.000Z',
    });
    expect(await manager.playable('s', 'en')).toBeNull();
  });
  it('prioritizes requested page, then upcoming pages', () => {
    const m = {
      ...manifest,
      pages: Array.from({ length: 5 }, (_, i) => ({
        ...manifest.pages[0],
        id: `p${i}`,
        illustration: {
          ...manifest.pages[0].illustration,
          id: `a${i}`,
          hash: `h${i}`,
        },
      })),
    };
    expect(
      prioritizedAssets(m, 2)
        .filter((a) => a.id.startsWith('a') && a.id.length > 1)
        .map((a) => a.id),
    ).toEqual(['a2', 'a3', 'a4', 'a0', 'a1']);
  });
});
