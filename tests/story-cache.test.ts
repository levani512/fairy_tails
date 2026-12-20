import { describe, expect, it, vi } from 'vitest';
import { StoryCache } from '../apps/cms/src/story-cache';
import type { Story } from '../packages/shared/src';
import { manifest } from './fixtures';

const book: Story = {
  id: manifest.id,
  status: 'published',
  updatedAt: manifest.updatedAt,
  slug: 'story',
  minAge: 2,
  maxAge: 6,
  tags: [],
  access: 'free',
  translations: {
    en: {
      title: manifest.title,
      description: 'Story',
      cover: manifest.pages[0].illustration,
      manifest,
    },
  },
};

describe('published story cache', () => {
  it('shares concurrent loads, honors publication checks and reloads a changed revision', async () => {
    const cache = new StoryCache();
    const load = vi.fn(async () => [book]);
    const [first, second] = await Promise.all([
      cache.load([book], load),
      cache.load([book], load),
    ]);
    expect(first).toEqual([book]);
    expect(second).toEqual(first);
    expect(load).toHaveBeenCalledOnce();
    expect(await cache.load([], load)).toEqual([]);
    const updated = {
      ...book,
      updatedAt: '2026-12-01T00:00:00.000Z',
      access: 'premium' as const,
    };
    load.mockResolvedValueOnce([updated]);
    expect(await cache.load([updated], load)).toEqual([updated]);
    expect(load).toHaveBeenCalledTimes(2);
  });
  it('batches misses, keeps requested order and evicts the oldest entry', async () => {
    const cache = new StoryCache(2);
    const load = vi.fn(async (ids: string[]) =>
      [...ids].reverse().map((id) => ({ ...book, id })),
    );
    const a = { ...book, id: 'a' },
      b = { ...book, id: 'b' },
      c = { ...book, id: 'c' };
    expect(await cache.load([a, b], load)).toEqual([a, b]);
    await cache.load([b, c], load);
    expect(load).toHaveBeenLastCalledWith(['c']);
    await cache.load([a], load);
    expect(load).toHaveBeenCalledTimes(3);
  });
  it('does not retain a rejected load, a missing record or a draft', async () => {
    const cache = new StoryCache();
    const load = vi
      .fn(async () => [book])
      .mockRejectedValueOnce(new Error('database unavailable'))
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ ...book, status: 'draft' }]);
    await expect(cache.load([book], load)).rejects.toThrow(
      'database unavailable',
    );
    expect(await cache.load([book], load)).toEqual([]);
    expect(await cache.load([book], load)).toEqual([]);
    expect(await cache.load([book], load)).toEqual([book]);
  });
});
