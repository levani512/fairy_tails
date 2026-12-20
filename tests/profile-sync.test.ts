import { expect, it, vi } from 'vitest';
type Payload = Parameters<typeof saveProfile>[0];
import { mergeChild } from '../packages/shared/src/merge-child';
import type { Child } from '../packages/shared/src/family';
import { saveProfile } from '../apps/cms/src/profile-sync';

const base: Child = {
  id: '9e5d784d-79f4-4761-881b-0be60bdc7dd9',
  name: 'Fox',
  age: 4,
  language: 'en',
  icon: '🦊',
  interests: [],
  revision: 1,
  favorites: ['a'],
  readingProgress: { 'story:en': 2 },
  inProgress: ['story:en'],
};

it('merges offline edits from two devices without restoring removed favorites', () => {
  const local = {
    ...base,
    favorites: [],
    readingProgress: { 'story:en': 3, 'other:en': 4 },
    inProgress: ['other:en', 'story:en'],
  };
  const remote = {
    ...base,
    revision: 2,
    age: 5,
    favorites: ['a', 'b'],
    readingProgress: { 'story:en': 9 },
    inProgress: [],
    completedStories: ['story'],
  };
  expect(mergeChild(base, local, remote)).toMatchObject({
    age: 5,
    favorites: ['b'],
    readingProgress: { 'story:en': 9, 'other:en': 4 },
    completedStories: ['story'],
    inProgress: ['other:en'],
  });
  expect(
    mergeChild(
      remote,
      {
        ...remote,
        readingProgress: { 'story:en': 0 },
        inProgress: ['story:en'],
      },
      { ...remote, age: 6 },
    ),
  ).toMatchObject({
    readingProgress: { 'story:en': 0 },
    inProgress: ['story:en'],
  });
});
it('reads a newer revision after losing a concurrent database write', async () => {
  const query = vi
    .fn()
    .mockResolvedValueOnce({ rows: [{ profile: base }] })
    .mockResolvedValueOnce({ rowCount: 0 })
    .mockResolvedValueOnce({
      rows: [{ profile: { ...base, age: 5, revision: 2 } }],
    })
    .mockResolvedValueOnce({ rowCount: 1 });
  const profile = await saveProfile(
    { db: { pool: { query } } } as unknown as Payload,
    3,
    { ...base, favorites: ['a', 'b'] },
    base,
  );
  expect(profile).toMatchObject({ age: 5, favorites: ['a', 'b'], revision: 3 });
  expect(query).toHaveBeenCalledTimes(4);
});
