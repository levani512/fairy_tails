import { expect, it, vi } from 'vitest';
type Payload = Parameters<typeof resumeNarration>[0];
import {
  narrationKey,
  resumeNarration,
} from '../apps/cms/src/narration-checkpoints';
import { narrationEndpoints } from '../apps/cms/src/narration-endpoints';

function fakePayload() {
  const saved = new Map();
  return {
    db: { pool: { query: async () => ({ rowCount: 1 }) } },
    kv: {
      get: async (key: string) => saved.get(key),
      set: async (key: string, value: unknown) => saved.set(key, value),
    },
  } as unknown as Payload;
}
const batch = {
  storyId: 1,
  pageId: 'page-id',
  language: 'en' as const,
  previousAudioId: '',
};
it('isolates paid results by story, page, language, voice, source audio and exact text', () => {
  const key = narrationKey(batch, 'generate', 'Once', 'voice');
  for (const change of [
    { storyId: 2 },
    { pageId: 'other' },
    { language: 'ka' as const },
    { previousAudioId: '42' },
  ])
    expect(
      narrationKey({ ...batch, ...change }, 'generate', 'Once', 'voice'),
    ).not.toBe(key);
  expect(narrationKey(batch, 'generate', 'Once!', 'voice')).not.toBe(key);
  expect(narrationKey(batch, 'generate', 'Once', 'other')).not.toBe(key);
});
it('recovers generated Media after a closed editor without another paid request or story update', async () => {
  const payload = fakePayload();
  const create = vi.fn(async () => ({ id: 88 }));
  const request = {
    user: { id: 7 },
    routeParams: { action: 'generate' },
    url: 'http://localhost:3000/api/narration/generate',
    headers: new Headers({ origin: 'http://localhost:3000' }),
    payload: {
      ...payload,
      config: { serverURL: 'http://localhost:3000' },
      create,
      findByID: async ({ collection }: { collection: string }) =>
        collection === 'media'
          ? { id: 88, mimeType: 'audio/mpeg' }
          : { pages: [{ id: batch.pageId }] },
    },
    json: async () => ({ text: 'Once', voiceId: 'voice', batch }),
  };
  const provider = vi.fn(async () => new Response('mock audio'));
  vi.stubEnv('ELEVENLABS_API_KEY', 'mock-key');
  vi.stubGlobal('fetch', provider);
  try {
    const send = () => narrationEndpoints[0].handler(request as never);
    await send();
    const retry = await send();
    expect(await retry.json()).toEqual({ id: 88 });
    expect(provider).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ collection: 'media' }),
    );
  } finally {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  }
});
it('retries a quota failure during sync while retaining completed audio and timings', async () => {
  const payload = fakePayload();
  const generate = vi.fn(async () => ({ id: 9 }));
  const align = vi
    .fn()
    .mockRejectedValueOnce(new Error('quota'))
    .mockResolvedValue({ durationMs: 500 });
  await resumeNarration(payload, 'audio', generate);
  await expect(resumeNarration(payload, 'sync', align)).rejects.toThrow(
    'quota',
  );
  for (let i = 0; i < 2; i++) {
    await resumeNarration(payload, 'audio', generate);
    await resumeNarration(payload, 'sync', align);
  }
  expect(generate).toHaveBeenCalledTimes(1);
  expect(align).toHaveBeenCalledTimes(2);
});
