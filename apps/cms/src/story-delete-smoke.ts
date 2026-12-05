import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { getPayload } from 'payload';
import config from './payload.config';

if (
  !['localhost', '127.0.0.1'].includes(
    new URL(process.env.DATABASE_URL!).hostname,
  )
)
  throw new Error('Run this check against a local database only.');
const payload = await getPayload({ config });
const stories: number[] = [];
let homeID: number | undefined;
try {
  for (let n = 0; n < 2; n++) {
    const story = await payload.create({
      collection: 'stories',
      data: {
        name: 'Temporary deletion check',
        title: 'Temporary deletion check',
        slug: `deletion-check-${randomUUID()}`,
        status: 'draft',
        defaultLanguage: 'en',
        minAge: 2,
        maxAge: 6,
        access: 'free',
        pages: [],
        coverPage: { transition: 'none' },
        endPage: { transition: 'none' },
      },
    });
    stories.push(story.id);
  }
  const home = await payload.create({
    collection: 'homes',
    data: {
      name: `Deletion check ${randomUUID()}`,
      active: false,
      include: [...stories],
      exclude: [stories[0]],
      entries: stories.map((story, order) => ({
        story,
        order,
        featured: true,
      })),
    },
  });
  homeID = home.id;
  await payload.delete({ collection: 'stories', id: stories[0] });
  stories.shift();
  const remaining = await payload.findByID({
    collection: 'homes',
    id: homeID,
    depth: 0,
  });
  assert.deepEqual(remaining.include, stories);
  assert.deepEqual(remaining.exclude, []);
  assert.equal(remaining.entries?.length, 1);
  assert.equal(remaining.entries?.[0].story, stories[0]);
  assert.equal(remaining.entries?.[0].featured, true);
  console.log(
    'PASS: story deletion removes its lobby references and preserves other entries.',
  );
} finally {
  if (homeID) await payload.delete({ collection: 'homes', id: homeID });
  for (const id of stories) await payload.delete({ collection: 'stories', id });
  await payload.destroy();
}
process.exit(0);
