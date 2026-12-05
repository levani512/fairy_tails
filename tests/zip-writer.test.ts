import { expect, it } from 'vitest';
import { writeZip } from '../apps/cms/src/zip-writer';
import { readStoryZip } from '../apps/cms/src/story-zip';
it('round-trips exported UTF-8 names and binary media through the importer', async () => {
  const manifest = {
    formatVersion: 1,
    title: 'Story',
    slug: 'story',
    pages: [{ illustration: 'media/სურათი.png' }],
  };
  const data = Buffer.from([0, 1, 2, 255, 3, 5]);
  const bytes = await writeZip(
    new Map([
      ['story.json', Buffer.from(JSON.stringify(manifest))],
      ['media/სურათი.png', data],
    ]),
  );
  const archive = readStoryZip(bytes);
  expect(archive.read('media/სურათი.png')).toEqual(data);
  expect(archive.story.pages[0].illustration).toBe('media/სურათი.png');
});
