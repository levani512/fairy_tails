import { expect, it } from 'vitest';
import { zip } from './helpers/story-zip';
import {
  readStoryZip,
  storyZipReferences,
  storyZipSchema,
} from '../apps/cms/src/story-zip';

const manifest = {
  formatVersion: 1,
  title: 'A story',
  slug: 'a-story',
  pages: [{ illustration: 'page.png' }],
};
it.each([true, false])(
  'reads normal ZIP compression=%s and applies draft defaults',
  (compress) => {
    const archive = readStoryZip(
      zip(
        { 'story.json': JSON.stringify(manifest), 'page.png': 'test' },
        compress,
      ),
    );
    expect(archive.story.language).toBe('en');
    expect(archive.read('page.png').toString()).toBe('test');
    expect(storyZipReferences(archive.story).get('page.png')).toBe('image/png');
    expect(() => archive.read('missing.png')).toThrow('Missing file');
  },
);
it('rejects unsafe paths, encrypted archives and corrupt data', () => {
  expect(() =>
    readStoryZip(
      zip({ 'story.json': JSON.stringify(manifest), '../page.png': 'test' }),
    ),
  ).toThrow('Unsafe');
  const bytes = zip({ 'story.json': JSON.stringify(manifest) }, false);
  bytes.writeUInt16LE(
    1,
    bytes.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02])) + 8,
  );
  expect(() => readStoryZip(bytes)).toThrow('Encrypted');
  const corrupt = zip({ 'story.json': JSON.stringify(manifest) }, false);
  corrupt[40] ^= 1;
  expect(() => readStoryZip(corrupt)).toThrow('Damaged');
});
it('rejects inflated size bombs before decompressing', () => {
  const bytes = zip({ 'story.json': JSON.stringify(manifest) });
  bytes.writeUInt32LE(
    400 * 1024 * 1024,
    bytes.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02])) + 24,
  );
  expect(() => readStoryZip(bytes)).toThrow('exceeds');
});
it('rejects wrong media types, duplicate languages and invalid quiz choices', () => {
  expect(() =>
    storyZipReferences(
      storyZipSchema.parse({ ...manifest, thumbnail: 'voice.mp3' }),
    ),
  ).toThrow('expected image');
  expect(
    storyZipSchema.safeParse({
      ...manifest,
      translations: [{ language: 'en', title: 'Duplicate', description: '' }],
    }).success,
  ).toBe(false);
  expect(
    storyZipSchema.safeParse({
      ...manifest,
      quiz: [{ question: 'Who?', answers: [{ text: 'A' }, { text: 'B' }] }],
    }).success,
  ).toBe(false);
  expect(
    storyZipSchema.safeParse({
      ...manifest,
      quiz: [{ question: 'Why?', answers: [] }],
    }).success,
  ).toBe(true);
});
