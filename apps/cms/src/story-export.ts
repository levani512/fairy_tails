import type { Endpoint, PayloadRequest } from 'payload';
import { readFile, stat } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { normalizeStoryMetadata } from './story-metadata';
import { normalizePageNarration } from './page-narration';
import { storyZipSchema, ZIP_LIMIT } from './story-zip';
import { writeZip } from './zip-writer';
import { privateObjectURL } from './s3';

export async function exportStoryZip(
  storyId: string | number,
  req: PayloadRequest,
) {
  const source = await req.payload.findByID({
    collection: 'stories',
    id: storyId,
    depth: 0,
    req,
    overrideAccess: false,
  });
  const s = normalizePageNarration(normalizeStoryMetadata(source));
  const entries = new Map<string, Buffer>(),
    paths = new Map<string, string>();
  let total = 0;
  const media = async (value: any): Promise<string | undefined> => {
    if (!value) return undefined;
    const id = String(value.id ?? value);
    if (paths.has(id)) return paths.get(id);
    const m = await req.payload.findByID({
      collection: 'media',
      id,
      depth: 0,
      req,
      overrideAccess: false,
    });
    if (!m.filename || basename(m.filename) !== m.filename)
      throw new Error(`Media ${id} has no usable file.`);
    const remaining = Math.min(ZIP_LIMIT, 300 * 1024 * 1024 - total);
    if ((m.filesize ?? 0) > remaining)
      throw new Error(
        'Story media exceeds ZIP import limits (150 MB per file / 300 MB total).',
      );
    let bytes: Buffer;
    if (process.env.S3_BUCKET) {
      const response = await fetch(await privateObjectURL(m.filename), {
        signal: AbortSignal.timeout(120000),
      });
      if (!response.ok || !response.body)
        throw new Error(`Cannot read media ${id}.`);
      const reader = response.body.getReader(),
        chunks: Buffer[] = [];
      let size = 0;
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.byteLength;
        if (size > remaining) {
          await reader.cancel();
          throw new Error('Story media exceeds ZIP import limits.');
        }
        chunks.push(Buffer.from(part.value));
      }
      bytes = Buffer.concat(chunks);
    } else {
      const file = resolve('media', m.filename);
      if ((await stat(file)).size > remaining)
        throw new Error('Story media exceeds ZIP import limits.');
      bytes = await readFile(file);
    }
    total += bytes.length;
    const path = `media/${id}-${m.filename.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    paths.set(id, path);
    entries.set(path, bytes);
    return path;
  };
  const related = async (
    collection: 'categories' | 'tags' | 'characters',
    values: any[],
  ) => {
    const results = [];
    for (const value of values ?? [])
      results.push(
        await req.payload.findByID({
          collection,
          id: value.id ?? value,
          depth: 0,
          locale: s.defaultLanguage,
          fallbackLocale: 'en',
          req,
          overrideAccess: false,
        }),
      );
    return results;
  };
  const music = async (m: any) => {
    if (!m?.asset) return undefined;
    const names = await req.payload.find({
      collection: 'background-music',
      where: { audio: { equals: m.asset.id ?? m.asset } },
      limit: 1,
      depth: 0,
      req,
      overrideAccess: false,
    });
    return {
      file: await media(m.asset),
      name: names.docs[0]?.name,
      volume: m.volume ?? 0.2,
      loop: m.loop ?? true,
      duck: m.duck ?? true,
      fadeMs: m.fadeMs ?? 400,
    };
  };
  const narration = async (n: any) => {
    if (!n) return undefined;
    const validTimings =
      !n.syncState ||
      (n.syncState.text === n.text &&
        n.syncState.audioId === String(n.narration?.id ?? n.narration));
    return {
      text: n.text ?? undefined,
      audio: await media(n.narration),
      delayMs: n.delayMs ?? 0,
      timings: validTimings ? (n.timings ?? undefined) : undefined,
    };
  };
  const page = async (p: any, bookend = false) => {
    if (!p) return undefined;
    const visual =
      p.defaultNarration?.video ??
      p.defaultNarration?.illustration ??
      p.video ??
      p.illustration ??
      (bookend ? s.defaultCover : undefined);
    if (!visual && bookend) return undefined;
    const effects = [];
    for (const e of p.effects ?? []) {
      const names = await req.payload.find({
        collection: 'sound-effects',
        where: { audio: { equals: e.asset?.id ?? e.asset } },
        limit: 1,
        depth: 0,
        req,
        overrideAccess: false,
      });
      effects.push({
        file: await media(e.asset),
        name: names.docs[0]?.name,
        atMs: e.atMs ?? 0,
        volume: e.volume ?? 0.5,
        animation: e.animation ?? true,
        durationMs: e.durationMs ?? 0,
      });
    }
    const translations = [];
    for (const t of p.translations ?? [])
      translations.push({
        ...(await narration(t)),
        language: t.language,
        illustration: await media(t.video ?? t.illustration),
      });
    return {
      name: p.name || undefined,
      illustration: await media(visual),
      transition: p.transition ?? 'fade',
      transitionMs: p.transitionMs ?? 300,
      narration: await narration(p.defaultNarration),
      translations,
      music: await music(p.music),
      effects,
    };
  };
  const translations = [];
  for (const t of s.translations ?? [])
    translations.push({
      language: t.language,
      title: t.title,
      description: t.description ?? '',
      cover: await media(t.cover),
      thumbnail: await media(t.thumbnail),
    });
  const characters = [];
  for (const c of await related('characters', s.characters))
    characters.push({
      name: (c as any).name,
      image: await media((c as any).image),
    });
  const pages = [];
  for (const p of s.pages ?? []) pages.push(await page(p));
  const manifest = storyZipSchema.parse({
    formatVersion: 1,
    title: s.title,
    slug: s.slug,
    description: s.description ?? '',
    language: s.defaultLanguage,
    minAge: s.minAge,
    maxAge: s.maxAge,
    access: s.access,
    cover: await media(s.defaultCover),
    thumbnail: await media(s.defaultThumbnail),
    categories: (await related('categories', s.categories)).map(
      (c: any) => c.name,
    ),
    tags: (await related('tags', s.tags)).map(
      (t: any) => t.label || t.identifier,
    ),
    characters,
    translations,
    music: await music(s.music),
    coverPage: await page(s.coverPage, true),
    endPage: await page(s.endPage, true),
    pages,
    quiz: (s.quiz ?? []).map((q: any) => ({
      question: q.question,
      answers: (q.answers ?? []).map((a: any) => ({
        text: a.text,
        correct: !!a.correct,
      })),
      explanation: q.explanation ?? undefined,
    })),
  });
  const json = Buffer.from(JSON.stringify(manifest, null, 2));
  if (json.length > 2 * 1024 * 1024 || total + json.length > 300 * 1024 * 1024)
    throw new Error('Story metadata or media exceeds ZIP import limits.');
  entries.set('story.json', json);
  entries.set(
    'README.txt',
    Buffer.from(
      'FairyTails story template\n\nEdit story.json and replace the media you want to change.\nChange title and slug before importing as a NEW story.\nKeep story.json at the ZIP root and all referenced media paths intact.\nAudio/text changes require new word timings: remove old timings and use Sync audio with text after import.\nImport creates a draft; existing stories are not overwritten.\n',
    ),
  );
  const bytes = await writeZip(entries);
  if (bytes.length > ZIP_LIMIT)
    throw new Error(
      'Compressed story exceeds the 150 MB import limit. Reduce media sizes before exporting.',
    );
  return { bytes, filename: `${s.slug}.zip` };
}

let exporting = false;
export const storyExportEndpoint: Endpoint = {
  path: '/story-export/:id',
  method: 'get',
  handler: async (req) => {
    if (!req.user || req.user.collection !== 'users')
      return Response.json(
        { error: 'Sign in as an administrator.' },
        { status: 401 },
      );
    if (exporting)
      return Response.json(
        { error: 'Another story export is running. Please wait.' },
        { status: 409 },
      );
    exporting = true;
    try {
      const result = await exportStoryZip(String(req.routeParams?.id), req);
      return new Response(new Uint8Array(result.bytes), {
        headers: {
          'Content-Type': 'application/zip',
          'Content-Disposition': `attachment; filename="${result.filename.replace(/[^a-zA-Z0-9._-]/g, '_')}"`,
          'Cache-Control': 'no-store',
        },
      });
    } catch (e) {
      return Response.json(
        { error: e instanceof Error ? e.message : 'Story export failed.' },
        { status: 400 },
      );
    } finally {
      exporting = false;
    }
  },
};
