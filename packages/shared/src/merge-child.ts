import type { Child } from './family';
import { unfinishedKeys } from './guest';

function pending(child: Child) {
  return unfinishedKeys({
    id: child.id,
    favorites: [],
    completed: child.completedStories ?? [],
    progress: child.readingProgress ?? {},
    inProgress: child.inProgress,
  });
}

// Replay only the changes made since this device last saw the shared profile.
// A same-story conflict keeps the furthest page. A deliberate reread still
// works when the other device has not changed that bookmark.
export function mergeChild(
  base: Child | undefined,
  local: Child,
  remote: Child,
): Child {
  if (local.id !== remote.id || (base && base.id !== local.id))
    throw new Error('Profile mismatch.');
  const result = { ...remote };
  for (const key of ['name', 'icon', 'age', 'language', 'interests'] as const) {
    if (base && JSON.stringify(base[key]) !== JSON.stringify(local[key]))
      Object.assign(result, { [key]: local[key] });
  }
  const favorites = new Set(remote.favorites);
  for (const id of base?.favorites ?? [])
    if (!local.favorites?.includes(id)) favorites.delete(id);
  for (const id of local.favorites ?? [])
    if (!base?.favorites?.includes(id)) favorites.add(id);
  result.favorites = [...favorites];
  result.completedStories = [
    ...new Set([
      ...(remote.completedStories ?? []),
      ...(local.completedStories ?? []),
    ]),
  ];
  const pages = { ...remote.readingProgress };
  const prior = base ? pending(base) : [],
    here = pending(local),
    there = pending(remote);
  const touched = new Set<string>();
  for (const [key, page] of Object.entries(local.readingProgress ?? {})) {
    const original = base?.readingProgress?.[key];
    const open = prior.includes(key);
    if (page === original && here.includes(key) === open) continue;
    const conflict =
      pages[key] !== undefined &&
      (pages[key] !== original || there.includes(key) !== open);
    if (
      conflict &&
      (pages[key] > page || (!there.includes(key) && here.includes(key)))
    )
      continue;
    pages[key] = page;
    touched.add(key);
  }
  result.readingProgress = pages;
  result.inProgress = [
    ...here.filter((k) => touched.has(k)),
    ...there.filter((k) => !touched.has(k)),
  ];
  return result;
}
