import {
  assetReferences,
  assetsOf,
  type Asset,
  type Manifest,
} from '../../shared/src/index';
type StoredAsset = Pick<Asset, 'hash' | 'bytes' | 'mime'>;
export interface AssetStore {
  has(a: Asset): Promise<boolean>;
  put(a: Asset, signal?: AbortSignal): Promise<void>;
  resolve(a: Asset, lifetime?: AbortSignal): Promise<string>;
  // Stores that can verify and resolve the same buffer avoid a second disk read.
  prepare?(a: Asset, lifetime: AbortSignal): Promise<string>;
  remove(a: StoredAsset): Promise<void>;
}
export interface MetadataStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}
export type DownloadState =
  | 'not-downloaded'
  | 'downloading'
  | 'downloaded'
  | 'update-available'
  | 'error'
  | 'insufficient-storage';
export type DownloadRecord = {
  manifest: Manifest;
  state: DownloadState;
  completed: number;
  error?: string;
};
export class DownloadManager {
  private listeners = new Set<(record: DownloadRecord) => void>();
  private progress = new Map<string, DownloadRecord>();
  subscribe(listener: (record: DownloadRecord) => void) {
    this.listeners.add(listener);
    this.progress.forEach(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  private publish(record: DownloadRecord) {
    const snapshot = { ...record };
    this.progress.set(
      this.key(record.manifest.id, record.manifest.language),
      snapshot,
    );
    this.listeners.forEach((listener) => {
      try {
        listener(snapshot);
      } catch {
        /* UI observers cannot interrupt a download. */
      }
    });
  }
  constructor(
    public assets: AssetStore,
    public metadata: MetadataStore,
    private temporaryBudgetBytes = 128 * 1024 * 1024,
  ) {}
  key(id: string, language: string) {
    return `download:${id}:${language}`;
  }
  async noteUpdate(id: string, language: string, updatedAt: string) {
    await this.metadata.set(`${this.key(id, language)}:latest`, updatedAt);
  }
  async open(
    id: string,
    language: string,
    fetchManifest: () => Promise<Manifest>,
  ) {
    const local = await this.playable(id, language);
    return local
      ? { manifest: local, downloaded: true }
      : { manifest: await fetchManifest(), downloaded: false };
  }
  async savedManifest(id: string, language: string) {
    const key = this.key(id, language);
    for (const suffix of ['', ':previous']) {
      const raw = await this.metadata.get(key + suffix);
      if (!raw) continue;
      const record = JSON.parse(raw) as DownloadRecord;
      if (record.state === 'downloaded' && usableOffline(record.manifest))
        return record.manifest;
    }
  }
  // Lobby badges only need metadata. Verify bytes before using an offline copy.
  async status(
    id: string,
    language: string,
    updatedAt?: string,
  ): Promise<DownloadRecord | null> {
    const raw = await this.metadata.get(this.key(id, language));
    if (!raw) return null;
    const r = JSON.parse(raw) as DownloadRecord;
    if (r.state === 'downloading' && !this.running.has(this.key(id, language)))
      r.state = 'error';
    const latest =
      updatedAt ??
      (await this.metadata.get(`${this.key(id, language)}:latest`));
    if (
      r.state === 'downloaded' &&
      latest &&
      Date.parse(latest) > Date.parse(r.manifest.updatedAt)
    )
      r.state = 'update-available';
    return r;
  }
  private checks = new Map<string, Promise<boolean>>();
  private async verified(manifest: Manifest) {
    const assets = assetsOf(manifest);
    for (let i = 0; i < assets.length; i += 4) {
      const checks = assets.slice(i, i + 4).map((asset) => {
        const checking = this.checks.get(asset.hash);
        if (checking) return checking;
        const check = this.assets
          .has(asset)
          .finally(() => this.checks.delete(asset.hash));
        this.checks.set(asset.hash, check);
        return check;
      });
      if (!(await Promise.all(checks)).every(Boolean)) return false;
    }
    return true;
  }
  async inspect(id: string, language: string, updatedAt?: string) {
    const record = await this.status(id, language, updatedAt);
    if (
      (record?.state === 'downloaded' ||
        record?.state === 'update-available') &&
      !(await this.verified(record.manifest))
    ) {
      record.state = 'error';
      this.publish(record);
    }
    return record;
  }
  private running = new Map<string, Promise<void>>();
  private updateScan?: Promise<void>;
  updateDownloaded(
    fetchUpdate: (current: Manifest) => Promise<Manifest | undefined>,
  ): Promise<void> {
    if (this.updateScan) return this.updateScan;
    this.updateScan = this.scanUpdates(fetchUpdate).finally(() => {
      this.updateScan = undefined;
    });
    return this.updateScan;
  }
  private async scanUpdates(
    fetchUpdate: (current: Manifest) => Promise<Manifest | undefined>,
  ) {
    const keys: string[] = JSON.parse(
      (await this.metadata.get('download-index')) ?? '[]',
    );
    for (const key of keys) {
      try {
        if (this.running.has(key)) continue;
        const raw = await this.metadata.get(key);
        if (!raw) continue;
        let record = JSON.parse(raw) as DownloadRecord;
        if (record.state !== 'downloaded') {
          const previous = await this.metadata.get(`${key}:previous`);
          if (!previous) continue;
          record = JSON.parse(previous) as DownloadRecord;
        }
        const updated = await fetchUpdate(record.manifest);
        if (!updated || this.key(updated.id, updated.language) !== key)
          continue;
        // The user may have removed or updated this download during the request.
        const latestRaw = await this.metadata.get(key);
        if (!latestRaw) continue;
        const latest = JSON.parse(latestRaw) as DownloadRecord;
        if (
          latest.state === 'downloaded' &&
          Date.parse(latest.manifest.updatedAt) >= Date.parse(updated.updatedAt)
        )
          continue;
        if (
          Date.parse(updated.updatedAt) > Date.parse(record.manifest.updatedAt)
        )
          await this.updateSaved(updated);
      } catch {
        // An unavailable story or failed update must not stop the remaining stories.
      }
    }
  }
  private tail: Promise<void> = Promise.resolve();
  private enqueue(task: () => Promise<void>) {
    const result = this.tail.then(task);
    this.tail = result.catch(() => {});
    return result;
  }
  private readers = new Map<symbol, Asset[]>();
  private deferredCleanup = new Map<string, StoredAsset>();
  retainForReading(manifest: Manifest, temporary = false): () => Promise<void> {
    const reader = Symbol('reader');
    const assets = assetsOf(manifest);
    this.readers.set(reader, assets);
    // Register the files before preloading so interrupted sessions are included
    // in the next cleanup, even if the process exits without releasing them.
    if (temporary)
      void this.enqueue(() => this.rememberTemporary(assets)).catch(() => {});
    return () =>
      this.enqueue(async () => {
        if (!this.readers.delete(reader)) return;
        if (temporary) await this.trimTemporary(assets);
        if (this.deferredCleanup.size)
          await this.removeUnreferenced([...this.deferredCleanup.values()]);
      });
  }
  private async temporaryFiles(assets: Asset[]) {
    const previous: StoredAsset[] = JSON.parse(
      (await this.metadata.get('temporary-assets')) ?? '[]',
    );
    const recent = new Map(previous.map((asset) => [asset.hash, asset]));
    // Store only file identities and sizes, never expiring delivery URLs.
    for (const { hash, bytes, mime } of assets) {
      recent.delete(hash);
      recent.set(hash, { hash, bytes, mime });
    }
    return [...recent.values()];
  }
  private async rememberTemporary(assets: Asset[]) {
    const recent = await this.temporaryFiles(assets);
    await this.metadata.set('temporary-assets', JSON.stringify(recent));
  }
  private async trimTemporary(assets: Asset[]) {
    const recent = await this.temporaryFiles(assets);
    const saved = await this.savedHashes();
    const temporary = recent.filter((asset) => !saved.has(asset.hash));
    let size = temporary.reduce((sum, asset) => sum + asset.bytes, 0);
    let evict = 0;
    while (size > this.temporaryBudgetBytes && evict < temporary.length)
      size -= temporary[evict++].bytes;
    await this.removeUnreferenced(temporary.slice(0, evict), saved);
    const kept = temporary.slice(evict);
    for (const asset of kept) this.deferredCleanup.delete(asset.hash);
    await this.metadata.set('temporary-assets', JSON.stringify(kept));
  }
  updateSaved(m: Manifest) {
    return this.scheduleDownload(m, () => {}, undefined, true);
  }
  download(
    m: Manifest,
    onProgress: (r: DownloadRecord) => void = () => {},
    signal?: AbortSignal,
  ): Promise<void> {
    return this.scheduleDownload(m, onProgress, signal, false);
  }
  private scheduleDownload(
    m: Manifest,
    onProgress: (r: DownloadRecord) => void,
    signal: AbortSignal | undefined,
    onlyIfSaved: boolean,
  ) {
    const key = this.key(m.id, m.language),
      existing = this.running.get(key);
    if (existing) return existing;
    const task = this.enqueue(async () => {
      // A removal or a newer revision may have won while the request was in flight.
      if (onlyIfSaved) {
        const current = await this.status(m.id, m.language);
        if (
          !current ||
          (current.state === 'downloaded' &&
            Date.parse(current.manifest.updatedAt) >= Date.parse(m.updatedAt))
        )
          return;
      }
      await this.perform(m, onProgress, signal);
    }).finally(() => this.running.delete(key));
    this.running.set(key, task);
    return task;
  }
  private async perform(
    m: Manifest,
    onProgress: (r: DownloadRecord) => void,
    signal?: AbortSignal,
  ) {
    const key = this.key(m.id, m.language),
      r: DownloadRecord = { manifest: m, state: 'downloading', completed: 0 };
    const previous = await this.inspect(m.id, m.language);
    if (
      previous?.state === 'downloaded' ||
      previous?.state === 'update-available'
    )
      await this.metadata.set(
        `${key}:previous`,
        JSON.stringify({ ...previous, state: 'downloaded' }),
      );
    const index: string[] = JSON.parse(
      (await this.metadata.get('download-index')) ?? '[]',
    );
    if (!index.includes(key))
      await this.metadata.set(
        'download-index',
        JSON.stringify([...index, key]),
      );
    const report = () => {
      this.publish(r);
      onProgress({ ...r });
    };
    const save = async () => {
      await this.metadata.set(key, JSON.stringify(r));
      report();
    };
    await save();
    try {
      // Persist state transitions, not a full copy of every page after each
      // file. A retry discovers completed files by their verified hashes.
      const assets = assetsOf(m);
      for (let i = 0; i < assets.length; i += 4) {
        const batch = await Promise.allSettled(
          assets.slice(i, i + 4).map(async (a) => {
            if (signal?.aborted) throw new Error('Download interrupted');
            if (!(await this.assets.has(a))) {
              await this.assets.put(a, signal);
              if (!(await this.assets.has(a)))
                throw new Error(`Asset verification failed: ${a.id}`);
            }
            if (signal?.aborted) throw new Error('Download interrupted');
            r.completed++;
            report();
          }),
        );
        // No writes from this batch may outlive its queue slot on failure.
        for (const result of batch)
          if (result.status === 'rejected') throw result.reason;
      }
      r.state = 'downloaded';
      await save();
    } catch (e) {
      r.state =
        e instanceof Error && /quota|space/i.test(e.message)
          ? 'insufficient-storage'
          : 'error';
      r.error = String(e);
      await save();
      throw e;
    }
    // Cleanup is best-effort: a deletion failure must not invalidate verified media.
    try {
      const old = await this.metadata.get(`${key}:previous`);
      await this.metadata.remove(`${key}:previous`);
      if (old)
        await this.removeUnreferenced(
          assetsOf((JSON.parse(old) as DownloadRecord).manifest),
        );
    } catch {
      /* Leftover bytes can be removed on a later explicit deletion. */
    }
  }
  remove(id: string, language: string) {
    return this.enqueue(() => this.performRemoval(id, language));
  }
  private async performRemoval(id: string, language: string) {
    const key = this.key(id, language),
      record = await this.status(id, language);
    if (!record) return;
    const old = await this.metadata.get(`${key}:previous`);
    const candidates = [
      ...assetsOf(record.manifest),
      ...(old ? assetsOf((JSON.parse(old) as DownloadRecord).manifest) : []),
    ];
    const index: string[] = JSON.parse(
        (await this.metadata.get('download-index')) ?? '[]',
      ),
      remaining = index.filter((k) => k !== key);
    await this.metadata.remove(key);
    await this.metadata.remove(`${key}:previous`);
    await this.metadata.remove(`${key}:latest`);
    await this.metadata.set('download-index', JSON.stringify(remaining));
    this.publish({
      manifest: record.manifest,
      state: 'not-downloaded',
      completed: 0,
    });
    await this.removeUnreferenced(candidates);
  }
  private async savedHashes() {
    const keys: string[] = JSON.parse(
        (await this.metadata.get('download-index')) ?? '[]',
      ),
      used = new Set<string>();
    for (const key of keys) {
      const preview = await this.metadata.get(
        key.replace(/^download:/, 'preview:'),
      );
      if (preview) {
        const { thumbnail, cover } = JSON.parse(preview);
        if (thumbnail) used.add(thumbnail.hash);
        if (cover) used.add(cover.hash);
      }
      for (const suffix of ['', ':previous']) {
        const raw = await this.metadata.get(key + suffix);
        if (raw)
          assetsOf((JSON.parse(raw) as DownloadRecord).manifest).forEach((a) =>
            used.add(a.hash),
          );
      }
    }
    return used;
  }
  private async removeUnreferenced(
    candidates: StoredAsset[],
    saved?: Set<string>,
  ) {
    const used = saved ?? (await this.savedHashes());
    for (const a of candidates) {
      const reading = [...this.readers.values()].some((assets) =>
        assets.some((asset) => asset.hash === a.hash),
      );
      if (reading) {
        this.deferredCleanup.set(a.hash, a);
      } else {
        if (!used.has(a.hash)) await this.assets.remove(a);
        this.deferredCleanup.delete(a.hash);
      }
    }
  }
  async playable(id: string, language: string) {
    let r = await this.inspect(id, language);
    if (r?.state !== 'downloaded' && r?.state !== 'update-available') {
      const old = await this.metadata.get(`${this.key(id, language)}:previous`);
      if (old) {
        const previous = JSON.parse(old) as DownloadRecord;
        if (await this.verified(previous.manifest)) r = previous;
      }
    }
    if (r?.state !== 'downloaded' && r?.state !== 'update-available')
      return null;
    return usableOffline(r.manifest) ? r.manifest : null;
  }
}
function usableOffline(manifest: Manifest) {
  return (
    manifest.access !== 'premium' ||
    (!!manifest.offlineUntil && Date.parse(manifest.offlineUntil) >= Date.now())
  );
}
export function prioritizedAssets(m: Manifest, index: number) {
  const order = [
    ...m.pages.slice(index, index + 3),
    ...m.pages.slice(index + 3),
    ...m.pages.slice(0, index),
  ];
  return assetsOf({ ...m, pages: order });
}

async function prepareAsset(
  store: AssetStore,
  asset: Asset,
  signal: AbortSignal,
) {
  for (let attempt = 0; ; attempt++) {
    if (signal.aborted) throw new Error('Loading cancelled');
    try {
      if (store.prepare) return await store.prepare(asset, signal);
      if (!(await store.has(asset))) {
        if (signal.aborted) throw new Error('Loading cancelled');
        await store.put(asset, signal);
      }
      if (signal.aborted) throw new Error('Loading cancelled');
      return await store.resolve(asset, signal);
    } catch (error) {
      // Retry only this file, once. Permanent failures need a new request or user action.
      if (signal.aborted) throw new Error('Loading cancelled');
      if (
        attempt ||
        !(error instanceof Error) ||
        !/network|failed to fetch|fetch failed|load failed|timed? ?out|\((408|5\d\d)\)/i.test(
          error.message,
        )
      )
        throw error;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
}
// Resolve each unique file only after it is available locally. Keep the original
// delivery URLs intact for download updates and retries.
export async function preload(
  m: Manifest,
  index: number,
  store: AssetStore,
  signal: AbortSignal,
  downloaded: boolean,
  onProgress: (percent: number) => void,
) {
  if (!m.pages[index]) throw new Error('Page not found');
  const queue = prioritizedAssets(m, index);
  const total = queue.reduce((sum, a) => sum + Math.max(1, a.bytes), 0);
  const urls = new Map<string, string>();
  let completed = 0;
  const checkActive = () => {
    if (signal.aborted) throw new Error('Loading cancelled');
  };
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (queue.length) {
        checkActive();
        const a = queue.shift()!;
        // DownloadManager.open already verified every file for offline readers.
        const url = downloaded
          ? await store.resolve(a, signal)
          : await prepareAsset(store, a, signal);
        checkActive();
        if (url === a.url)
          throw new Error('Story media could not be saved on this device.');
        urls.set(a.hash, url);
        completed += Math.max(1, a.bytes);
        onProgress(Math.floor((100 * completed) / total));
      }
    }),
  );
  const copy = structuredClone(m);
  for (const ref of assetReferences(copy)) ref.url = urls.get(ref.hash)!;
  return copy;
}
