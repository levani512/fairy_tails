import { expect, it, vi } from 'vitest';
import {
  mkdtemp,
  mkdir,
  writeFile,
  readFile,
  readdir,
  rm,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runPendingMedia } from '../workers/media/src/pending';
import { processMedia } from '../workers/media/src/process';

type MediaPayload = Parameters<typeof runPendingMedia>[0];

it('a stale worker cannot publish after expiry and the restart reuses the original backup', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ft-restart-'));
  const cms = join(root, 'apps', 'cms');
  const media = join(cms, 'media');
  const kv = new Map<string, unknown>();
  let state = 'pending',
    expired = false;
  const update = vi.fn(async ({ data, filePath }) => {
    expect(await readFile(filePath, 'utf8')).toBe('complete');
    state = data.processing;
  });
  const payload = {
    db: { pool: { query: async () => ({ rowCount: expired ? 0 : 1 }) } },
    kv: {
      get: async (key: string) => kv.get(key),
      set: async (key: string, value: unknown) => kv.set(key, value),
      delete: async (key: string) => kv.delete(key),
    },
    findByID: async () => ({
      id: 1,
      filename: 'voice.wav',
      hash: 'original',
      mimeType: 'audio/wav',
      processing: state,
    }),
    update,
  } as unknown as MediaPayload;
  const outputs: string[] = [];
  let first = true;
  const encode = async (args: string[]) => {
    const output = args.at(-1)!;
    outputs.push(output);
    await writeFile(output, first ? 'partial' : 'complete');
    if (first) {
      expired = true;
      first = false;
    }
    return 'Duration: 00:00:01.10';
  };
  const run = () =>
    runPendingMedia(payload, 1, cms, (p, j, d, k, c) =>
      processMedia(p, j, d, k, c, encode),
    );
  try {
    await mkdir(media, { recursive: true });
    await writeFile(join(media, 'voice.wav'), 'original');
    expect(await run()).toBe(false);
    expect(state).toBe('pending');
    expect(update).not.toHaveBeenCalled();
    expired = false;
    expect(await run()).toBe(true);
    expect(await run()).toBe(false);
    expect(update).toHaveBeenCalledTimes(1);
    expect(outputs[0]).not.toEqual(outputs[1]);
    expect(await readdir(join(media, 'originals'))).toHaveLength(1);
    expect(kv.size).toBe(0);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

it('does not start work when another worker holds the lease', async () => {
  const process = vi.fn();
  const payload = {
    db: { pool: { query: async () => ({ rowCount: 0 }) } },
  } as unknown as MediaPayload;
  expect(await runPendingMedia(payload, 1, '', process)).toBeUndefined();
  expect(process).not.toHaveBeenCalled();
});
