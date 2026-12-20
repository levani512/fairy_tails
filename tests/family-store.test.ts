import { beforeEach, expect, it, vi } from 'vitest';
const data = vi.hoisted(() => new Map<string, string>());
vi.mock('../apps/client/src/storage', () => ({
  metadata: {
    get: async (key: string) => data.get(key) ?? null,
    set: async (key: string, value: string) => {
      data.set(key, value);
    },
    remove: async (key: string) => {
      data.delete(key);
    },
  },
}));
vi.mock('../apps/client/src/api', () => ({
  api: { base: 'http://localhost:3000/api/v1' },
}));
import {
  saveChild,
  selectChild,
  loadFamily,
  quizChild,
  recordAttempt,
  loadReader,
  toggleReaderFavorite,
  recordReading,
  syncFamily,
} from '../apps/client/src/family-store';
import {
  readingSession,
  readingPage,
} from '../apps/client/src/reading-progress';
import { manifest } from './fixtures';
import { metadata } from '../apps/client/src/storage';
import type { Child, QuizAttempt } from '../packages/shared/src/family';
const child: Child = {
  id: 'aac7b3a4-aaca-4673-bef9-70d5b9c8aed3',
  name: 'Fox',
  icon: '🦊',
  age: 4,
  interests: ['Nature'],
  language: 'en',
};
const other = {
  ...child,
  id: '9339b8f8-fcb2-449c-980a-e50125afdb10',
  name: 'Bear',
};
beforeEach(() => data.clear());
it('restores each child’s own likes and reading progress after switching', async () => {
  await saveChild(child);
  await saveChild(other);
  await toggleReaderFavorite('pigs');
  await recordReading('pigs', 'en', 2, true);
  await selectChild(other.id);
  expect((await loadReader()).favorites).toEqual([]);
  expect((await loadReader()).progress).toEqual({});
  await toggleReaderFavorite('moon');
  await selectChild(child.id);
  await saveChild({ ...child, name: 'New name' });
  expect((await loadReader()).favorites).toEqual(['pigs']);
  expect((await loadReader()).progress['pigs:en']).toBe(2);
  expect((await loadReader()).completed).toEqual(['pigs']);
  await toggleReaderFavorite('pigs');
  await selectChild(other.id);
  expect((await loadReader()).favorites).toEqual(['moon']);
});
it('persists editing, active child switching, and separate child attempts', async () => {
  await saveChild(child);
  await saveChild(other);
  await selectChild(other.id);
  expect((await quizChild()).child?.name).toBe('Bear');
  const attempt: QuizAttempt = {
    id: 'c4f3a7c7-4266-40b5-b04a-145bba59897f',
    childId: other.id,
    storyId: '30',
    storyTitle: 'Test',
    language: 'en',
    completedAt: new Date().toISOString(),
    answers: [{ question: 'Why?' }],
  };
  await recordAttempt('device', attempt);
  await recordAttempt('device', attempt);
  await saveChild({ ...other, age: 6 });
  const family = await loadFamily();
  expect(family.children).toHaveLength(2);
  expect(family.attempts).toHaveLength(1);
  expect(family.attempts[0].childId).toBe(other.id);
  expect(family.children.find((c) => c.id === other.id)?.age).toBe(6);
});
it('keeps device profiles out of a different parent namespace', async () => {
  await saveChild(child);
  data.set('parent-account', JSON.stringify({ id: 'parent-2' }));
  expect((await loadFamily()).children).toEqual([]);
  data.delete('parent-account');
  expect((await loadFamily()).children[0].name).toBe('Fox');
});

it('checkpoints before leaving and records an ending once even when closing with X', async () => {
  await saveChild(child);
  await saveChild(other);
  const session = readingSession('s', 'en');
  const book = structuredClone(manifest);
  book.pages.push({ ...book.pages[0], id: 'end', kind: 'end' });
  expect(readingPage(book, 1, true)).toBeUndefined();
  expect(readingPage(undefined, 0, false)).toBeUndefined();
  await session.checkpoint(0, false);
  expect((await loadReader()).inProgress).toEqual(['s:en']);
  const end = readingPage(book, 1, false)!;
  expect(end).toEqual({ index: 1, complete: true });
  const writes = vi.spyOn(metadata, 'set');
  await session.checkpoint(end.index, end.complete);
  expect(await loadReader()).toMatchObject({
    inProgress: [],
    completed: ['s'],
  });
  await session.exit(1, true);
  expect(writes).toHaveBeenCalledTimes(1);
  writes.mockRestore();
  await session.checkpoint(0, false);
  expect(await loadReader()).toMatchObject({
    inProgress: ['s:en'],
    completed: ['s'],
  });
  await selectChild(other.id);
  expect((await loadReader()).inProgress).toBeUndefined();
  await selectChild(child.id);
  expect((await loadReader()).inProgress).toEqual(['s:en']);
});

it('retries a failed bookmark and allows exit even if the device remains full', async () => {
  await saveChild(child);
  const session = readingSession('s', 'en');
  const writes = vi.spyOn(metadata, 'set').mockRejectedValue(new Error('full'));
  try {
    await session.checkpoint(2, false);
    await expect(session.exit(2, false)).resolves.toBeUndefined();
    expect(writes).toHaveBeenCalledTimes(2);
  } finally {
    writes.mockRestore();
  }
  await session.checkpoint(2, false);
  expect((await loadReader()).progress['s:en']).toBe(2);
});

it('preserves reading order when a legacy server returns the same pages without recency data', async () => {
  data.set('parent-account', JSON.stringify({ id: 'parent' }));
  await saveChild(child);
  await recordReading('a', 'en', 1, false);
  await recordReading('b', 'en', 1, false);
  await recordReading('a', 'en', 2, false);
  const legacy = {
    ...child,
    readingProgress: { 'a:en': 2, 'b:en': 1 },
    completedStories: [],
  };
  vi.stubGlobal('fetch', async () =>
    Response.json({ children: [legacy], attempts: [] }),
  );
  try {
    await syncFamily();
    expect((await loadReader()).inProgress).toEqual(['a:en', 'b:en']);
    legacy.readingProgress['b:en'] = 4;
    await syncFamily();
    expect((await loadReader()).inProgress).toBeUndefined();
  } finally {
    vi.unstubAllGlobals();
  }
});

it('keeps local page turns writable while a previous profile sync waits for the network', async () => {
  data.set('parent-account', JSON.stringify({ id: 'parent' }));
  await saveChild(child);
  let release!: () => void;
  const delayed = new Promise<void>((resolve) => {
    release = resolve;
  });
  const request = vi.fn(async (url: string) => {
    await delayed;
    return Response.json(
      url.endsWith('/family') ? { children: [child], attempts: [] } : {},
    );
  });
  vi.stubGlobal('fetch', request);
  try {
    const syncing = syncFamily();
    await vi.waitFor(() => expect(request).toHaveBeenCalledOnce());
    await recordReading('s', 'en', 3, false);
    expect((await loadReader()).progress['s:en']).toBe(3);
    release();
    await syncing;
    expect((await loadReader()).progress['s:en']).toBe(3);
    expect(JSON.parse(data.get('family:parent')!).dirtyChildren).toEqual([
      child.id,
    ]);
  } finally {
    release();
    vi.unstubAllGlobals();
  }
});

it('keeps offline quiz attempts through failed and partial responses until confirmed', async () => {
  data.set('parent-account', JSON.stringify({ id: 'parent' }));
  await saveChild(child);
  const attempt: QuizAttempt = {
    id: '6faa1753-d3fe-4e92-a095-bcb70a5a5e46',
    childId: child.id,
    storyId: 's',
    storyTitle: 'Test',
    language: 'en',
    answers: [{ question: 'Why?' }],
    completedAt: new Date().toISOString(),
  };
  let online = false,
    confirmed = false;
  vi.stubGlobal('fetch', async (url: string) => {
    if (!online) throw new Error('offline');
    return Response.json(
      url.endsWith('/family')
        ? {
            owner: 'parent',
            children: [child],
            attempts: confirmed ? [attempt] : [],
          }
        : { ok: true },
    );
  });
  try {
    await recordAttempt('parent', attempt);
    await expect(syncFamily()).rejects.toThrow('offline');
    online = true;
    await syncFamily();
    expect(JSON.parse(data.get('family:parent')!).pendingAttempts).toEqual([
      attempt.id,
    ]);
    expect((await loadFamily()).attempts).toEqual([attempt]);
    confirmed = true;
    await syncFamily();
    expect(JSON.parse(data.get('family:parent')!).pendingAttempts).toEqual([]);
    expect((await loadFamily()).attempts).toEqual([attempt]);
  } finally {
    vi.unstubAllGlobals();
  }
});
it('does not merge a different account response into a cached account', async () => {
  data.set('parent-account', JSON.stringify({ id: 'parent' }));
  await saveChild(child);
  vi.stubGlobal('fetch', async () =>
    Response.json({ owner: 'different', children: [other], attempts: [] }),
  );
  try {
    await expect(syncFamily()).rejects.toThrow('Account changed');
    expect((await loadFamily()).children.map((c) => c.id)).toEqual([child.id]);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('keeps the confirmed revision if the connection drops before the family refresh', async () => {
  data.set('parent-account', JSON.stringify({ id: 'parent' }));
  let remote: Child = { ...child, revision: 1 };
  let offline = false;
  const revisions: number[] = [];
  vi.stubGlobal('fetch', async (url: string, options: RequestInit) => {
    if (url.endsWith('/child')) {
      const edit = JSON.parse(String(options.body));
      revisions.push(edit.base.revision);
      remote = { ...remote, age: edit.age, revision: remote.revision! + 1 };
      return Response.json({ profile: remote });
    }
    if (offline) throw new Error('offline');
    return Response.json({ owner: 'parent', children: [remote], attempts: [] });
  });
  try {
    await syncFamily();
    await saveChild({ ...child, age: 5 });
    offline = true;
    await expect(syncFamily()).rejects.toThrow('offline');
    await saveChild(child);
    offline = false;
    await syncFamily();
    expect(revisions).toEqual([1, 2]);
    expect((await loadFamily()).children[0].age).toBe(child.age);
  } finally {
    vi.unstubAllGlobals();
  }
});
