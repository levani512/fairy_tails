import { expect, it, vi } from 'vitest';
import { withCachedDescription } from '../apps/client/src/cover-description';
import { manifest } from './fixtures';

const metadata = (values: Record<string, string>) => ({
  get: vi.fn(async (key: string) => values[key] ?? null),
  set: vi.fn(async () => {}),
  remove: vi.fn(async () => {}),
});

it('fills an older downloaded cover from saved preview metadata', async () => {
  const store = metadata({
    'preview:s:en': JSON.stringify({
      id: 's',
      description: 'Three little pigs building houses',
    }),
  });
  const result = await withCachedDescription(manifest, store);
  expect(result.description).toBe('Three little pigs building houses');
  expect(result.pages).toBe(manifest.pages);
  expect(manifest.description).toBeUndefined();
});

it('falls back to the same language catalog when the preview is damaged', async () => {
  const store = metadata({
    'preview:s:en': '{',
    'catalog:en:home': JSON.stringify([
      { id: 'other', description: 'Wrong story' },
      { id: 's', description: 'Saved description' },
    ]),
  });
  expect((await withCachedDescription(manifest, store)).description).toBe(
    'Saved description',
  );
});

it('keeps an existing description and tolerates missing offline metadata', async () => {
  const store = metadata({});
  const complete = { ...manifest, description: 'Current description' };
  expect(await withCachedDescription(complete, store)).toBe(complete);
  expect(store.get).not.toHaveBeenCalled();
  expect(await withCachedDescription(manifest, store)).toBe(manifest);
});
