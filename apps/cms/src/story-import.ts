import type { Endpoint, PayloadRequest } from 'payload';
import { basename } from 'node:path';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { validAdminOrigin } from './admin-origin';
import {
  readStoryZip,
  storyZipReferences,
  ZIP_LIMIT,
  type StoryZip,
} from './story-zip';
import { slugFromName } from './editor-utils';

let importing = false;
async function body(req: PayloadRequest) {
  if (Number(req.headers.get('content-length')) > ZIP_LIMIT)
    throw new Error('ZIP exceeds 150 MB.');
  const reader = req.body?.getReader();
  if (!reader) throw new Error('Choose a ZIP file.');
  const chunks: Buffer[] = [];
  let size = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.byteLength;
    if (size > ZIP_LIMIT) {
      await reader.cancel();
      throw new Error('ZIP exceeds 150 MB.');
    }
    chunks.push(Buffer.from(part.value));
  }
  return Buffer.concat(chunks);
}

export const storyImportEndpoint: Endpoint = {
  path: '/story-import',
  method: 'post',
  handler: async (req) => {
    if (!req.user || req.user.collection !== 'users')
      return Response.json(
        { error: 'Sign in as an administrator.' },
        { status: 401 },
      );
    if (
      !validAdminOrigin(
        req.headers.get('origin'),
        req.url,
        req.payload.config.serverURL,
      )
    )
      return Response.json({ error: 'Invalid origin.' }, { status: 403 });
    if (importing)
      return Response.json(
        { error: 'Another ZIP is being checked or imported. Please wait.' },
        { status: 409 },
      );
    importing = true;
    const created: { collection: any; id: number | string }[] = [];
    try {
      const archive = readStoryZip(await body(req));
      const s = archive.story;
      const existing = await req.payload.find({
        collection: 'stories',
        where: { slug: { equals: s.slug } },
        limit: 1,
        depth: 0,
        req,
        overrideAccess: false,
      });
      if (existing.docs.length)
        throw new Error(
          `A story with slug "${s.slug}" already exists. Change slug in story.json to import a new story.`,
        );
      const refs = storyZipReferences(s);
      // Verify every referenced entry before creating anything. No archive paths are written to disk.
      for (const [file, mime] of refs) {
        const data = archive.read(file);
        if (!data.length) throw new Error(`Empty media file: ${file}`);
        if (mime.startsWith('image/')) {
          try {
            await sharp(data).metadata();
          } catch {
            throw new Error(`Invalid image: ${file}`);
          }
        }
      }
      const summary = {
        title: s.title,
        pages: s.pages.length,
        media: refs.size,
        languages: [s.language, ...s.translations.map((t) => t.language)],
        questions: s.quiz.length,
      };
      if (new URL(req.url!).searchParams.get('preview') === '1')
        return Response.json({ summary });
      const create = async (collection: any, data: any, extra = {}) => {
        const result = await req.payload.create({
          collection,
          data,
          req,
          overrideAccess: false,
          ...extra,
        });
        created.push({ collection, id: result.id });
        return result.id;
      };
      const ids = new Map<string, number | string>();
      for (const [file, mime] of refs) {
        const data = archive.read(file);
        ids.set(
          file,
          await create(
            'media',
            { alt: basename(file).replace(/\.[^.]+$/, '') },
            {
              file: {
                data,
                mimetype: mime,
                name: `${randomUUID()}-${basename(file)}`,
                size: data.length,
              },
            },
          ),
        );
      }
      const id = (file?: string) => (file ? ids.get(file) : undefined);
      const categories = [],
        tags = [],
        characters = [];
      for (const name of [...new Set(s.categories)]) {
        const match = await req.payload.find({
          collection: 'categories',
          where: { name: { equals: name } },
          limit: 1,
          req,
          overrideAccess: false,
        });
        categories.push(
          match.docs[0]?.id ??
            (await create('categories', { name, active: true })),
        );
      }
      for (const name of [...new Set(s.tags)]) {
        const identifier = slugFromName(name);
        if (!identifier)
          throw new Error(`Tag "${name}" needs letters or numbers.`);
        const match = await req.payload.find({
          collection: 'tags',
          where: { identifier: { equals: identifier } },
          limit: 1,
          req,
          overrideAccess: false,
        });
        tags.push(
          match.docs[0]?.id ??
            (await create(
              'tags',
              { identifier, label: name, active: true },
              { locale: s.language },
            )),
        );
      }
      for (const character of s.characters) {
        const match = await req.payload.find({
          collection: 'characters',
          where: { name: { equals: character.name } },
          limit: 1,
          req,
          overrideAccess: false,
        });
        characters.push(
          match.docs[0]?.id ??
            (await create('characters', {
              name: character.name,
              image: id(character.image),
              active: true,
            })),
        );
      }
      const music = (m: StoryZip['music']) =>
        m
          ? {
              asset: id(m.file),
              volume: m.volume,
              loop: m.loop,
              duck: m.duck,
              fadeMs: m.fadeMs,
            }
          : undefined;
      const narration = (n: any) =>
        n
          ? {
              text: n.text,
              narration: id(n.audio),
              delayMs: n.delayMs,
              timings: n.timings,
              illustration: id(n.illustration),
              ...(n.timings?.length && n.audio && n.text
                ? { syncState: { text: n.text, audioId: String(id(n.audio)) } }
                : {}),
            }
          : undefined;
      const page = (p: StoryZip['coverPage'], index = 0) =>
        p
          ? {
              name: p.name ?? `page_${index + 1}`,
              illustration: id(p.illustration),
              transition: p.transition,
              transitionMs: p.transitionMs,
              defaultNarration: narration(p.narration),
              translations: p.translations.map((t) => ({
                ...narration(t),
                language: t.language,
              })),
              music: music(p.music),
              effects: p.effects.map((e) => ({
                asset: id(e.file),
                atMs: e.atMs,
                volume: e.volume,
                animation: e.animation,
                durationMs: e.durationMs,
              })),
            }
          : undefined;
      const library = new Set<string>();
      const addSound = async (
        track: { file: string; name?: string } | undefined,
        collection: 'background-music' | 'sound-effects',
      ) => {
        if (!track || library.has(`${collection}:${track.file}`)) return;
        library.add(`${collection}:${track.file}`);
        await create(collection, {
          name: track.name ?? basename(track.file).replace(/\.[^.]+$/, ''),
          audio: id(track.file),
        });
      };
      await addSound(s.music, 'background-music');
      for (const p of [s.coverPage, ...s.pages, s.endPage]) {
        if (!p) continue;
        await addSound(p.music, 'background-music');
        for (const e of p.effects) await addSound(e, 'sound-effects');
      }
      const storyId = await create('stories', {
        title: s.title,
        slug: s.slug,
        description: s.description,
        defaultLanguage: s.language,
        status: 'draft',
        minAge: s.minAge,
        maxAge: s.maxAge,
        access: s.access,
        defaultCover: id(s.cover),
        defaultThumbnail: id(s.thumbnail),
        categories,
        tags,
        characters,
        music: music(s.music),
        translations: s.translations.map((t) => ({
          language: t.language,
          title: t.title,
          description: t.description,
          cover: id(t.cover),
          thumbnail: id(t.thumbnail),
        })),
        coverPage: page(s.coverPage),
        endPage: page(s.endPage),
        pages: s.pages.map(page),
        quiz: s.quiz,
      });
      return Response.json({ id: storyId, summary });
    } catch (error) {
      const failed = [];
      for (const item of created.reverse()) {
        try {
          await req.payload.delete({ ...item, req, overrideAccess: false });
        } catch {
          failed.push(`${item.collection}/${item.id}`);
        }
      }
      if (failed.length)
        req.payload.logger.error(
          `ZIP cleanup requires attention: ${failed.join(', ')}`,
        );
      return Response.json(
        {
          error:
            (error instanceof Error ? error.message : 'ZIP import failed.') +
            (failed.length
              ? ' Some imported files could not be cleaned up; check server logs.'
              : ''),
        },
        { status: 400 },
      );
    } finally {
      importing = false;
    }
  },
};
