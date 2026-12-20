import { mergeChild } from '../../../packages/shared/src/merge-child';
import { metadata, guests, type Guest } from './storage';
import { api } from './api';
import { bookmark } from '../../../packages/shared/src/guest';
import {
  childSchema,
  quizAttemptSchema,
  type Child,
  type Family,
  type QuizAttempt,
} from '../../../packages/shared/src/family';
export type Parent = {
  id: string;
  email?: string;
  provider: 'google' | 'apple';
};
type Stored = Family & {
  dirtyChildren: string[];
  pendingAttempts: string[];
  synced?: Record<string, Child>;
};
export const parentBase = () =>
  api.base.replace(/\/api\/v1\/?$/, '/api/parent');
export async function parentRequest<T>(
  path: string,
  data?: unknown,
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`${parentBase()}/${path}`, {
      signal: controller.signal,
      credentials: 'include',
      ...(data === undefined
        ? {}
        : {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
          }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error ?? 'Unable to connect.');
    return body;
  } finally {
    clearTimeout(timeout);
  }
}
export async function cachedParent(): Promise<Parent | null> {
  return JSON.parse((await metadata.get('parent-account')) ?? 'null');
}
export async function refreshParent() {
  const { parent } = await parentRequest<{ parent: Parent | null }>('session');
  await metadata.set('parent-account', JSON.stringify(parent));
  return parent;
}
export async function signOut() {
  await parentRequest('logout', {});
  await metadata.remove('parent-account');
}
const owner = async () => (await cachedParent())?.id ?? 'device';
const empty = (): Stored => ({
  children: [],
  attempts: [],
  dirtyChildren: [],
  pendingAttempts: [],
});
async function read(key: string): Promise<Stored> {
  return JSON.parse(
    (await metadata.get(`family:${key}`)) ?? JSON.stringify(empty()),
  );
}
async function write(key: string, state: Stored) {
  await metadata.set(`family:${key}`, JSON.stringify(state));
}
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const result = queue.then(fn);
  queue = result.catch(() => {});
  return result;
}
export async function loadFamily(): Promise<Family> {
  await queue;
  return read(await owner());
}
export async function importDeviceFamily() {
  await serial(async () => {
    const parent = await cachedParent();
    if (!parent) throw new Error('Sign in first.');
    const local = await read('device'),
      account = await read(parent.id);
    for (const child of local.children) {
      if (!account.children.some((c) => c.id === child.id)) {
        account.children.push(child);
        account.dirtyChildren.push(child.id);
      }
    }
    for (const attempt of local.attempts) {
      if (!account.attempts.some((a) => a.id === attempt.id)) {
        account.attempts.push(attempt);
        account.pendingAttempts.push(attempt.id);
      }
    }
    account.activeChildId ??= local.activeChildId;
    await write(parent.id, account);
  });
  await syncFamily();
}
export async function saveChild(child: Child) {
  const valid = childSchema.parse(child);
  await serial(async () => {
    const key = await owner(),
      state = await read(key);
    const existing = state.children.find((c) => c.id === valid.id);
    if (
      existing &&
      key !== 'device' &&
      !state.dirtyChildren.includes(valid.id)
    ) {
      state.synced ??= {};
      state.synced[valid.id] ??= existing;
    }
    state.children = [
      ...state.children.filter((c) => c.id !== valid.id),
      {
        ...valid,
        favorites: existing?.favorites ?? valid.favorites,
        readingProgress: existing?.readingProgress ?? valid.readingProgress,
        inProgress: existing?.inProgress ?? valid.inProgress,
        completedStories: existing?.completedStories ?? valid.completedStories,
      },
    ];
    state.activeChildId ??= valid.id;
    state.dirtyChildren = [...new Set([...state.dirtyChildren, valid.id])];
    await write(key, state);
  });
}
export async function selectChild(id: string) {
  await serial(async () => {
    const key = await owner(),
      state = await read(key);
    if (state.children.some((c) => c.id === id)) {
      state.activeChildId = id;
      await write(key, state);
    }
  });
}
export async function quizChild() {
  await queue;
  const key = await owner(),
    state = await read(key);
  return {
    owner: key,
    child: state.children.find((c) => c.id === state.activeChildId),
  };
}
function readerFor(child: Child): Guest {
  return {
    id: child.id,
    favorites: child.favorites ?? [],
    progress: child.readingProgress ?? {},
    inProgress: child.inProgress,
    completed: child.completedStories ?? [],
  };
}
export async function loadReader(): Promise<Guest> {
  const { child } = await quizChild();
  return child ? readerFor(child) : guests.load();
}
async function updateReader(
  change: (reader: Guest) => Guest,
  fallback: () => Promise<Guest>,
  sync = true,
): Promise<Guest> {
  const result = await serial(async () => {
    const key = await owner(),
      state = await read(key);
    const child = state.children.find((c) => c.id === state.activeChildId);
    if (!child) return fallback();
    if (key !== 'device' && !state.dirtyChildren.includes(child.id)) {
      state.synced ??= {};
      state.synced[child.id] ??= { ...child };
    }
    const reader = change(readerFor(child));
    child.favorites = reader.favorites;
    child.readingProgress = reader.progress;
    child.inProgress = reader.inProgress;
    child.completedStories = reader.completed;
    state.dirtyChildren = [...new Set([...state.dirtyChildren, child.id])];
    await write(key, state);
    return reader;
  });
  if (sync) void syncFamily().catch(() => {});
  return result;
}
export function toggleReaderFavorite(id: string) {
  return updateReader(
    (reader) => ({
      ...reader,
      favorites: reader.favorites.includes(id)
        ? reader.favorites.filter((f) => f !== id)
        : [...reader.favorites, id],
    }),
    () => guests.toggleFavorite(id),
  );
}
export function recordReading(
  id: string,
  language: string,
  page: number,
  completed: boolean,
) {
  return updateReader(
    (reader) => bookmark(reader, id, language, page, completed),
    () => guests.recordProgress(id, language, page, completed),
    // Save every page locally. The reader flushes to the account on exit or background.
    false,
  );
}
export async function recordAttempt(key: string, attempt: QuizAttempt) {
  const valid = quizAttemptSchema.parse(attempt);
  await serial(async () => {
    const state = await read(key);
    if (
      !state.children.some((c) => c.id === valid.childId) ||
      state.attempts.some((a) => a.id === valid.id)
    )
      return;
    state.attempts.push(valid);
    state.pendingAttempts.push(valid.id);
    await write(key, state);
  });
  if (key === (await owner())) void syncFamily().catch(() => {});
}
let syncing: Promise<void> | undefined;
let syncAgain = false;
export function syncFamily(): Promise<void> {
  if (syncing) {
    syncAgain = true;
    return syncing;
  }
  syncing = (async () => {
    do {
      syncAgain = false;
      await syncSnapshot();
    } while (syncAgain);
  })().finally(() => {
    syncing = undefined;
  });
  return syncing;
}

// Apply each acknowledgement before the next request. Losing the connection
// during a later request must not make a second edit look like a stale undo.
function reconcileProfile(
  current: Stored,
  profile: Child,
  previous?: Child,
  posted?: Child,
  fallback?: Child,
) {
  const id = profile.id;
  current.synced ??= {};
  const baseline = current.synced[id];
  if ((baseline?.revision ?? 0) > (profile.revision ?? 0))
    return previous ?? baseline!;
  // Older servers omit recency. Preserve it only for unchanged bookmarks.
  if (
    profile.inProgress === undefined &&
    previous?.inProgress &&
    sameBookmarks(profile, previous)
  )
    profile.inProgress = previous.inProgress;
  current.synced[id] = profile;
  if (
    previous &&
    current.dirtyChildren.includes(id) &&
    JSON.stringify(posted) !== JSON.stringify(previous)
  ) {
    const base = posted ?? baseline ?? fallback;
    return base ? mergeChild(base, previous, profile) : previous;
  }
  current.dirtyChildren = current.dirtyChildren.filter((key) => key !== id);
  return profile;
}

async function syncSnapshot() {
  const parent = await cachedParent();
  if (!parent) return;
  const key = parent.id;
  // Never hold the write queue during a network request.
  const snapshot = await serial(() => read(key));
  const sent = new Map<string, Child>();
  for (const child of snapshot.children) {
    if (!snapshot.dirtyChildren.includes(child.id)) continue;
    if ((await owner()) !== key) return;
    const reply = await parentRequest<{ profile?: Child }>('child', {
      ...child,
      owner: key,
      base: snapshot.synced?.[child.id],
    });
    if (!reply.profile) {
      sent.set(child.id, child);
      continue;
    }
    const profile = childSchema.parse(reply.profile);
    if (profile.id !== child.id) throw new Error('Profile mismatch.');
    await serial(async () => {
      if ((await owner()) !== key) return;
      const current = await read(key);
      const index = current.children.findIndex((c) => c.id === child.id);
      if (index < 0) return;
      current.children[index] = reconcileProfile(
        current,
        profile,
        current.children[index],
        child,
      );
      await write(key, current);
    });
  }
  for (const attempt of snapshot.attempts) {
    if (!snapshot.pendingAttempts.includes(attempt.id)) continue;
    if ((await owner()) !== key) return;
    await parentRequest('attempt', { ...attempt, owner: key });
  }
  if ((await owner()) !== key) return;
  const remote = await parentRequest<Family & { owner?: string }>('family');
  if (remote.owner !== undefined && remote.owner !== key)
    throw new Error('Account changed during sync.');
  const profiles = remote.children.map((child) => childSchema.parse(child));
  const attempts = remote.attempts.map((attempt) =>
    quizAttemptSchema.parse(attempt),
  );
  await serial(async () => {
    if ((await owner()) !== key) return;
    const current = await read(key);
    const local = new Map(current.children.map((child) => [child.id, child]));
    const originals = new Map(
      snapshot.children.map((child) => [child.id, child]),
    );
    const merged = profiles.map((profile) => {
      const id = profile.id;
      const previous = local.get(id);
      local.delete(id);
      return reconcileProfile(
        current,
        profile,
        previous,
        sent.get(id),
        originals.get(id),
      );
    });
    current.children = [...merged, ...local.values()];
    // A partial family response must never erase an attempt. Keep retrying
    // unconfirmed IDs; the server accepts a duplicate ID only once.
    const ids = new Set(attempts.map((attempt) => attempt.id));
    current.pendingAttempts = current.pendingAttempts.filter(
      (id) => !ids.has(id),
    );
    current.attempts = [
      ...attempts,
      ...current.attempts.filter((attempt) => !ids.has(attempt.id)),
    ];
    if (!current.children.some((child) => child.id === current.activeChildId))
      current.activeChildId = current.children[0]?.id;
    await write(key, current);
  });
}

function sameBookmarks(first: Child, second: Child) {
  const pages = first.readingProgress ?? {},
    previous = second.readingProgress ?? {};
  return (
    Object.keys(pages).length === Object.keys(previous).length &&
    Object.keys(pages).every((key) => pages[key] === previous[key]) &&
    JSON.stringify(first.completedStories) ===
      JSON.stringify(second.completedStories)
  );
}
