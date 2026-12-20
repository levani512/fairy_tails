import { describe, expect, it } from 'vitest';
import {
  matchesLobby,
  childAgeGroup,
  interestScore,
  rankedStories,
  continueReading,
  quizAvailable,
} from '../apps/client/src/lobby';
import { bookmark, type Guest } from '../packages/shared/src/guest';
import { manifest } from './fixtures';
import type { Preview } from '../packages/shared/src';
const story = {
  minAge: 2,
  maxAge: 6,
  tags: ['animals', 'friendship'],
  categories: ['night', 'series'],
  characters: ['pig', 'wolf'],
} as Preview;
describe('story actions', () => {
  it('resumes the most recent unfinished story for this language regardless of catalog order', () => {
    const a = { ...story, id: 'a' },
      b = { ...story, id: 'b' };
    let reader: Guest = {
      id: 'guest',
      favorites: [],
      completed: [],
      progress: {},
    };
    reader = bookmark(reader, 'b', 'en', 3, false);
    reader = bookmark(reader, 'a', 'en', 2, false);
    reader = bookmark(reader, 'b', 'es', 1, false);
    expect(continueReading([a, b], reader, 'en')).toBe(a);
    expect(continueReading([b, a], reader, 'en')).toBe(a);
    expect(continueReading([a, b], reader, 'es')).toBe(b);
    expect(continueReading([b], reader, 'en')).toBe(b);
    expect(continueReading([a, b], reader, 'ka')).toBeUndefined();
    reader = bookmark(reader, 'a', 'en', 5, true);
    expect(continueReading([a, b], reader, 'en')).toBe(b);
    reader = bookmark(reader, 'a', 'en', 0, false);
    expect(continueReading([a, b], reader, 'en')).toBe(a);
    expect(reader.completed).toEqual(['a']);
  });
  it('uses the saved revision first and checks legacy previews for open questions', async () => {
    const quiz = [{ question: 'What happened next?', answers: [] }];
    const legacy = async () => ({ quiz });
    const unavailable = async () => {
      throw new Error('No network expected');
    };
    expect(await quizAvailable(story, undefined, legacy)).toBe(true);
    expect(await quizAvailable(story, undefined, async () => ({}))).toBe(false);
    expect(
      await quizAvailable({ ...story, hasQuiz: false }, undefined, unavailable),
    ).toBe(false);
    expect(
      await quizAvailable({ ...story, hasQuiz: true }, manifest, unavailable),
    ).toBe(false);
    expect(
      await quizAvailable(
        { ...story, hasQuiz: false },
        { ...manifest, quiz },
        unavailable,
      ),
    ).toBe(true);
  });
});
describe('lobby filters', () => {
  it('ranks a combined catalog without mutating it or shuffling tied stories', () => {
    const items = ['a', 'b', 'c'].map((id) => ({
      ...story,
      id,
      tags: id === 'c' ? ['animals'] : [],
    }));
    const ranked = rankedStories(
      items,
      ['Animals'],
      [{ id: 'animals', active: true, order: 0, labels: { en: 'Animals' } }],
      [],
      [],
    );
    expect(ranked.map((s) => s.id)).toEqual(['c', 'a', 'b']);
    expect(items.map((s) => s.id)).toEqual(['a', 'b', 'c']);
  });
  it('selects the child age band and matches normalized interests against story taxonomy', () => {
    expect([1, 2, 4, 6, 9, 17].map(childAgeGroup)).toEqual([
      '1',
      '2–3',
      '4–5',
      '6–8',
      '9+',
      '9+',
    ]);
    const tags = [
      {
        id: 'animals',
        active: true,
        order: 0,
        labels: { en: '♧ Animals', es: 'Animales' },
      },
    ];
    expect(interestScore(story, ['Animals'], tags)).toBe(1);
    expect(interestScore(story, ['Space'], tags)).toBe(0);
    expect(
      interestScore(story, ['Night Stories'], tags, [
        { id: 'night', name: 'Night Stories', active: true, order: 0 },
      ]),
    ).toBe(1);
  });
  it('matches every age group overlapped by ages 2–6', () => {
    for (const age of ['2–3', '4–5', '6–8'])
      expect(matchesLobby(story, age, [], '')).toBe(true);
    expect(matchesLobby(story, '9+', [], '')).toBe(false);
  });
  it('combines category with all selected topic tags', () => {
    expect(matchesLobby(story, '', ['animals', 'friendship'], 'night')).toBe(
      true,
    );
    expect(matchesLobby(story, '', ['magic'], 'night')).toBe(false);
    expect(matchesLobby(story, '', [], 'day')).toBe(false);
    expect(matchesLobby(story, '', [], 'series')).toBe(true);
  });
  it('matches any selected character while respecting other filters', () => {
    expect(
      matchesLobby(story, '4–5', ['animals'], 'night', ['fox', 'wolf']),
    ).toBe(true);
    expect(matchesLobby(story, '', [], '', ['fox'])).toBe(false);
    expect(matchesLobby(story, '', [], 'day', ['wolf'])).toBe(false);
  });
  it('does not infer categories or characters from specially named tags', () => {
    const legacy = {
      ...story,
      categories: undefined,
      characters: undefined,
      tags: ['Night Stories', 'Series: Wolf'],
    };
    expect(matchesLobby(legacy, '', [], 'night')).toBe(false);
    expect(matchesLobby(legacy, '', [], '', ['wolf'])).toBe(false);
    expect(matchesLobby(legacy, '', [], '')).toBe(true);
  });
  it('does not cap the 9+ age range', () => {
    expect(
      matchesLobby({ ...story, minAge: 10, maxAge: 12 }, '9+', [], ''),
    ).toBe(true);
  });
});
