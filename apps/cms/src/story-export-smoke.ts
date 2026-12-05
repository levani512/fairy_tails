import 'dotenv/config';
import { getPayload, createLocalReq } from 'payload';
import config from './payload.config';
import { exportStoryZip } from './story-export';
import { readStoryZip, storyZipReferences } from './story-zip';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const payload = await getPayload({ config });
try {
  const user = (await payload.find({ collection: 'users', limit: 1, depth: 0 }))
    .docs[0];
  assert.ok(user);
  const req = await createLocalReq(
    { user: { ...user, collection: 'users' } },
    payload,
  );
  const result = await exportStoryZip(30, req);
  const archive = readStoryZip(result.bytes);
  assert.equal(archive.story.title, 'Three Little Pigs');
  for (const file of storyZipReferences(archive.story).keys())
    assert.ok(archive.read(file).length);
  const original = await payload.findByID({
    collection: 'stories',
    id: 30,
    depth: 0,
  });
  assert.equal(archive.story.pages.length, original.pages?.length);
  assert.equal(archive.story.quiz.length, original.quiz?.length ?? 0);
  await mkdir('../../artifacts', { recursive: true });
  await writeFile(`../../artifacts/${result.filename}`, result.bytes);
  console.log(
    `PASS: exported ${archive.story.pages.length} pages, ${archive.files.size - 2} media files; ZIP ${(result.bytes.length / 1024 / 1024).toFixed(1)} MB. Saved artifacts/${result.filename}`,
  );
} finally {
  await payload.destroy();
}
process.exit(0);
