import 'dotenv/config';
import { getPayload } from 'payload';
import config from './payload.config';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { zip } from '../../../tests/helpers/story-zip';
const payload = await getPayload({ config });
const password = randomUUID();
const testSlug = `zip-import-check-${randomUUID()}`;
const email = `zip-check-${randomUUID()}@example.invalid`;
const admin = await payload.create({
  collection: 'users',
  data: { email, password },
});
const remove: { collection: any; id: number }[] = [];
try {
  const login = await payload.login({
    collection: 'users',
    data: { email, password },
  });
  const bytes = zip({
    'story.json': JSON.stringify({
      formatVersion: 1,
      title: 'ZIP import verification',
      slug: testSlug,
      description: 'Temporary verification',
      language: 'en',
      categories: [testSlug],
      tags: [testSlug],
      characters: [{ name: testSlug, image: 'cover.png' }],
      coverPage: { illustration: 'cover.png' },
      endPage: { illustration: 'cover.png' },
      music: { file: 'sound.wav', name: 'ZIP test music' },
      translations: [
        { language: 'es', title: 'Prueba ZIP', description: 'Prueba' },
      ],
      pages: [
        {
          illustration: 'cover.png',
          narration: { text: 'Hello!', audio: 'sound.wav' },
          translations: [{ language: 'es', text: 'Hola', audio: 'sound.wav' }],
          effects: [
            {
              file: 'sound.wav',
              name: 'ZIP test effect',
              atMs: 300,
              animation: false,
            },
          ],
        },
      ],
      quiz: [{ question: 'What happened?', answers: [] }],
    }),
    'cover.png': await readFile('../client/assets/story-design/favicon.png'),
    'sound.wav': await readFile('../client/assets/quiz-correct.wav'),
  });
  const headers = {
    Authorization: `JWT ${login.token}`,
    Origin: 'http://localhost:3000',
    'Content-Type': 'application/zip',
  };
  const unauth = await fetch('http://localhost:3000/api/story-import', {
    method: 'POST',
    body: bytes,
  });
  assert.equal(unauth.status, 401);
  const preview = await fetch(
    'http://localhost:3000/api/story-import?preview=1',
    { method: 'POST', headers, body: bytes },
  );
  const info = await preview.json();
  assert.equal(preview.status, 200, JSON.stringify(info));
  assert.equal(info.summary.pages, 1);
  const before = await payload.find({
    collection: 'stories',
    where: { slug: { equals: testSlug } },
    depth: 0,
  });
  assert.equal(before.totalDocs, 0);
  const response = await fetch('http://localhost:3000/api/story-import', {
    method: 'POST',
    headers,
    body: bytes,
  });
  const result = await response.json();
  assert.equal(response.status, 200, JSON.stringify(result));
  remove.push({ collection: 'stories', id: result.id });
  const story = await payload.findByID({
    collection: 'stories',
    id: result.id,
    depth: 0,
  });
  for (const [collection, ids] of [
    ['categories', story.categories],
    ['tags', story.tags],
    ['characters', story.characters],
  ] as const)
    for (const id of ids ?? []) remove.push({ collection, id: Number(id) });
  remove.push({
    collection: 'media',
    id: Number(story.coverPage.illustration),
  });
  const audioId = Number(story.pages?.[0].defaultNarration?.narration);
  for (const collection of ['background-music', 'sound-effects'] as const) {
    const tracks = await payload.find({
      collection,
      where: { audio: { equals: audioId } },
      depth: 0,
    });
    assert.equal(tracks.totalDocs, 1);
    remove.unshift(...tracks.docs.map((t) => ({ collection, id: t.id })));
  }
  remove.push({ collection: 'media', id: audioId });
  assert.equal(story.status, 'draft');
  assert.equal(story.pages?.length, 1);
  assert.equal(story.pages?.[0].illustration, story.coverPage.illustration);
  assert.equal(story.pages?.[0].defaultNarration?.text, 'Hello!');
  assert.equal(story.endPage.illustration, story.coverPage.illustration);
  assert.equal(story.characters?.length, 1);
  assert.equal(story.quiz?.[0].answers?.length, 0);
  assert.equal(story.pages?.[0].translations?.[0].language, 'es');
  assert.equal(story.pages?.[0].effects?.[0].asset, audioId);
  assert.equal(story.music?.asset, audioId);
  assert.equal(story.pages?.[0].effects?.[0].animation, false);
  const duplicate = await fetch('http://localhost:3000/api/story-import', {
    method: 'POST',
    headers,
    body: bytes,
  });
  assert.equal(duplicate.status, 400);
  console.log(
    'PASS: authenticated ZIP preview/import, draft media reuse, taxonomy, bookends, quiz, duplicate rejection.',
  );
} finally {
  for (const item of remove) await payload.delete(item);
  await payload.delete({ collection: 'users', id: admin.id });
  await payload.destroy();
}
process.exit(0);
