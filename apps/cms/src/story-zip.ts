import { inflateRawSync, crc32 } from 'node:zlib';
import { z } from 'zod';

export const ZIP_LIMIT = 150 * 1024 * 1024;
const path = z
  .string()
  .min(1)
  .max(240)
  .refine(
    (s) =>
      !s.includes('\\') &&
      !s.startsWith('/') &&
      !s.includes(':') &&
      s.split('/').every((p) => p && p !== '.' && p !== '..'),
    'Use a relative ZIP path with forward slashes.',
  );
const label = z.string().trim().min(1).max(300);
const ms = z.number().int().min(0).max(86400000);
const language = z.enum(['en', 'es', 'ka']);
const timing = z
  .object({ index: ms, text: z.string(), offset: ms, startMs: ms, endMs: ms })
  .strict();
const narration = z
  .object({
    text: z.string().max(50000).optional(),
    audio: path.optional(),
    delayMs: ms.default(0),
    timings: z.array(timing).max(10000).optional(),
  })
  .strict();
const music = z
  .object({
    file: path,
    name: label.optional(),
    volume: z.number().min(0).max(1).default(0.2),
    loop: z.boolean().default(true),
    duck: z.boolean().default(true),
    fadeMs: ms.default(400),
  })
  .strict();
const effect = z
  .object({
    file: path,
    name: label.optional(),
    atMs: ms.default(0),
    volume: z.number().min(0).max(1).default(0.5),
    animation: z.boolean().default(true),
    durationMs: ms.default(0),
  })
  .strict();
const page = z
  .object({
    name: label.optional(),
    illustration: path,
    transition: z.enum(['fade', 'slide', 'none']).default('fade'),
    transitionMs: ms.default(300),
    narration: narration.optional(),
    translations: z
      .array(narration.extend({ language, illustration: path.optional() }))
      .max(2)
      .default([]),
    music: music.optional(),
    effects: z.array(effect).max(50).default([]),
  })
  .strict();
export const storyZipSchema = z
  .object({
    formatVersion: z.literal(1),
    title: label,
    slug: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .max(150),
    description: z.string().max(10000).default(''),
    language: language.default('en'),
    minAge: z.number().int().min(0).max(18).default(2),
    maxAge: z.number().int().min(0).max(18).default(8),
    access: z.enum(['free', 'premium']).default('free'),
    cover: path.optional(),
    thumbnail: path.optional(),
    categories: z.array(label).max(50).default([]),
    tags: z.array(label).max(100).default([]),
    characters: z
      .array(z.object({ name: label, image: path }).strict())
      .max(50)
      .default([]),
    translations: z
      .array(
        z
          .object({
            language,
            title: label,
            description: z.string().max(10000),
            cover: path.optional(),
            thumbnail: path.optional(),
          })
          .strict(),
      )
      .max(2)
      .default([]),
    music: music.optional(),
    coverPage: page.optional(),
    endPage: page.optional(),
    pages: z.array(page).min(1).max(100),
    quiz: z
      .array(
        z
          .object({
            question: label,
            answers: z
              .array(
                z
                  .object({ text: label, correct: z.boolean().default(false) })
                  .strict(),
              )
              .max(6)
              .default([]),
            explanation: z.string().max(2000).optional(),
          })
          .strict()
          .refine(
            (q) =>
              !q.answers.length ||
              (q.answers.length >= 2 &&
                q.answers.filter((a) => a.correct).length === 1),
            'Use no answers for open questions, or 2–6 answers with exactly one correct.',
          ),
      )
      .max(50)
      .default([]),
  })
  .strict()
  .superRefine((s, ctx) => {
    if (s.minAge > s.maxAge)
      ctx.addIssue({
        code: 'custom',
        path: ['maxAge'],
        message: 'Maximum age must be at least minimum age.',
      });
    const check = (rows: { language: string }[], at: (string | number)[]) => {
      const seen = new Set<string>([s.language]);
      rows.forEach((t, i) => {
        if (seen.has(t.language))
          ctx.addIssue({
            code: 'custom',
            path: [...at, i, 'language'],
            message: 'Duplicate/default language in translations.',
          });
        seen.add(t.language);
      });
    };
    check(s.translations, ['translations']);
    s.pages.forEach((p, i) =>
      check(p.translations, ['pages', i, 'translations']),
    );
    if (s.coverPage)
      check(s.coverPage.translations, ['coverPage', 'translations']);
    if (s.endPage) check(s.endPage.translations, ['endPage', 'translations']);
  });
export type StoryZip = z.infer<typeof storyZipSchema>;

// Read ZIP entries in memory; never extract archive paths onto the server's disk.
export function readStoryZip(bytes: Buffer) {
  if (bytes.length > ZIP_LIMIT) throw new Error('ZIP exceeds 150 MB.');
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (
      bytes.readUInt32LE(i) === 0x06054b50 &&
      i + 22 + bytes.readUInt16LE(i + 20) === bytes.length
    ) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error('Invalid ZIP file.');
  const count = bytes.readUInt16LE(end + 10),
    start = bytes.readUInt32LE(end + 16),
    size = bytes.readUInt32LE(end + 12);
  if (
    bytes.readUInt32LE(end + 4) ||
    bytes.readUInt16LE(end + 8) !== count ||
    count > 1000 ||
    count === 65535 ||
    start + size !== end
  )
    throw new Error(
      'Unsupported ZIP: use a normal, single-volume ZIP with at most 1,000 entries.',
    );
  const files = new Map<
    string,
    {
      offset: number;
      compressed: number;
      length: number;
      method: number;
      checksum: number;
    }
  >();
  let at = start,
    total = 0;
  for (let n = 0; n < count; n++) {
    if (at + 46 > end || bytes.readUInt32LE(at) !== 0x02014b50)
      throw new Error('Invalid ZIP directory.');
    const flags = bytes.readUInt16LE(at + 8),
      method = bytes.readUInt16LE(at + 10),
      compressed = bytes.readUInt32LE(at + 20),
      length = bytes.readUInt32LE(at + 24),
      nameLength = bytes.readUInt16LE(at + 28);
    const next =
      at +
      46 +
      nameLength +
      bytes.readUInt16LE(at + 30) +
      bytes.readUInt16LE(at + 32);
    if (
      next > end ||
      flags & 1 ||
      ![0, 8].includes(method) ||
      bytes.readUInt16LE(at + 34) ||
      ((bytes.readUInt32LE(at + 38) >>> 16) & 0xf000) === 0xa000
    )
      throw new Error(
        'Encrypted, linked or unsupported ZIP entries are not allowed.',
      );
    const name = bytes.subarray(at + 46, at + 46 + nameLength).toString('utf8');
    if (!path.safeParse(name.replace(/\/$/, '')).success || name.includes('\0'))
      throw new Error('Unsafe ZIP filename.');
    total += length;
    if (length > ZIP_LIMIT || total > 300 * 1024 * 1024)
      throw new Error(
        'Uncompressed ZIP exceeds 300 MB or a file exceeds 150 MB.',
      );
    if (!name.endsWith('/')) {
      if (files.has(name)) throw new Error(`Duplicate ZIP file: ${name}`);
      const offset = bytes.readUInt32LE(at + 42);
      if (offset + 30 > start || bytes.readUInt32LE(offset) !== 0x04034b50)
        throw new Error('Invalid ZIP entry.');
      const body =
        offset +
        30 +
        bytes.readUInt16LE(offset + 26) +
        bytes.readUInt16LE(offset + 28);
      if (body + compressed > start)
        throw new Error('Invalid ZIP entry length.');
      files.set(name, {
        offset: body,
        compressed,
        length,
        method,
        checksum: bytes.readUInt32LE(at + 16),
      });
    }
    at = next;
  }
  if (at !== end) throw new Error('Invalid ZIP directory length.');
  const read = (name: string) => {
    const f = files.get(name);
    if (!f) throw new Error(`Missing file: ${name}`);
    const raw = bytes.subarray(f.offset, f.offset + f.compressed);
    const data =
      f.method === 0
        ? raw
        : inflateRawSync(raw, { maxOutputLength: Math.max(1, f.length) });
    if (data.length !== f.length || crc32(data) !== f.checksum)
      throw new Error(`Damaged ZIP file: ${name}`);
    return data;
  };
  if (!files.has('story.json'))
    throw new Error(
      'Put story.json at the root of the ZIP, not inside another folder.',
    );
  if (files.get('story.json')!.length > 2 * 1024 * 1024)
    throw new Error('story.json exceeds 2 MB.');
  const parsed = storyZipSchema.safeParse(
    JSON.parse(read('story.json').toString('utf8').replace(/^\uFEFF/, '')),
  );
  if (!parsed.success)
    throw new Error(
      parsed.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('\n')
        .slice(0, 3000),
    );
  return { story: parsed.data, read, files };
}

export const mediaMime: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  mp4: 'video/mp4',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
};
export function storyZipReferences(s: StoryZip) {
  const refs = new Map<string, string>();
  const add = (file: string | undefined, kind: string) => {
    if (!file) return;
    const mime = mediaMime[file.split('.').pop()!.toLowerCase()];
    if (
      !mime ||
      (kind === 'visual'
        ? !/^(image|video)\//.test(mime)
        : !mime.startsWith(kind + '/'))
    )
      throw new Error(`${file}: expected ${kind} file.`);
    refs.set(file, mime);
  };
  const narr = (n: any) => {
    add(n?.audio, 'audio');
    add(n?.illustration, 'visual');
  };
  add(s.cover, 'image');
  add(s.thumbnail, 'image');
  add(s.music?.file, 'audio');
  for (const c of s.characters) add(c.image, 'image');
  for (const t of s.translations) {
    add(t.cover, 'image');
    add(t.thumbnail, 'image');
  }
  for (const p of [s.coverPage, ...s.pages, s.endPage]) {
    if (!p) continue;
    add(p.illustration, 'visual');
    narr(p.narration);
    p.translations.forEach(narr);
    add(p.music?.file, 'audio');
    p.effects.forEach((e) => add(e.file, 'audio'));
  }
  return refs;
}
