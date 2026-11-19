import { describe, it, expect, vi } from 'vitest';
import {
  DownloadManager,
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
describe('offline storage', () => {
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
    store.put = async () => {
      throw new Error('Connection lost');
    };
    await expect(manager.download(updated)).rejects.toThrow();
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
