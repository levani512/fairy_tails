import type { Payload } from 'payload';
import { pageVisual } from '../page-visual';
import { pageNarrationLanguages } from '../page-narration';
import {
  validatePublished,
  type Asset,
  type Story,
  type Manifest,
} from '../../../../packages/shared/src/index';
import type { Story as PayloadStory } from '../payload-types';
import type { StoryMedia } from './media';

type Translation = Pick<Manifest, 'language' | 'title' | 'description'>;

export async function storyManifest(
  doc: PayloadStory,
  story: Story,
  t: Translation,
  storyCover: Asset,
  payload: Payload,
  media: StoryMedia,
) {
  const { resolve, music, effects } = media;
  const results = await Promise.allSettled(
    (doc.pages ?? []).map(async (p, i) => {
      const l = pageNarrationLanguages(p, doc.defaultLanguage).find(
        (x) => x.language === t.language,
      );
      if (!l) throw new Error(`Page ${i + 1}: missing ${t.language}`);
      const missing = [];
      if (
        l.syncState &&
        (l.syncState.text !== l.text ||
          l.syncState.audioId !== String(l.narration?.id ?? l.narration))
      )
        throw new Error(
          `Page ${i + 1}: narration changed. Sync audio with text again.`,
        );
      if (!l.text?.trim()) missing.push('narration text');
      if (!l.narration) missing.push('narration audio');
      if (!(l.durationMs > 0) && l.narration) {
        const audio = await payload.findByID({
          collection: 'media',
          id: l.narration?.id ?? l.narration,
          depth: 0,
          overrideAccess: true,
        });
        const reason =
          audio.processing === 'pending'
            ? 'Narration audio is still processing. Wait for processing to finish, then save again.'
            : audio.processing === 'error'
              ? `Narration audio processing failed. Check Media record ${audio.id} and retry processing.`
              : 'The selected narration audio has no recorded duration. Its media processing needs to be repaired.';
        throw new Error(`Page ${i + 1}: ${reason}`);
      }
      if (!(l.durationMs > 0)) missing.push('narration duration');
      if (!Array.isArray(l.timings) || !l.timings.length)
        missing.push('word timings');
      if (missing.length)
        throw new Error(`Page ${i + 1}: add ${missing.join(', ')}.`);
      return {
        id: p.id ?? `page-${i}`,
        name: p.name,
        text: l.text,
        ...pageVisual(
          await resolve(l.video ?? l.illustration ?? p.video ?? p.illustration),
          storyCover,
        ),
        fit: 'contain',
        layout: 'below',
        transition: p.transition,
        transitionMs: p.transitionMs,
        narration: await resolve(l.narration),
        durationMs: l.durationMs,
        delayMs: l.delayMs,
        timings: l.timings,
        music: await music(p.music),

        effects: await effects(p.effects),
      };
    }),
  );
  const pages = [];
  const errors: string[] = [];
  for (const item of results) {
    if (item.status === 'fulfilled') pages.push(item.value);
    else
      errors.push(
        item.reason instanceof Error
          ? item.reason.message
          : 'Unable to load page.',
      );
  }
  if (errors.length) throw new Error(errors.join('\n'));
  const bookend = async (kind: 'cover' | 'end') => {
    const p: Partial<PayloadStory['coverPage']> =
      (kind === 'cover' ? doc.coverPage : doc.endPage) ?? {};
    const l =
      pageNarrationLanguages(p, doc.defaultLanguage).find(
        (x) => x.language === t.language,
      ) ?? {};
    return {
      id: `bookend-${kind}-${story.id}`,
      kind,
      name: kind === 'cover' ? 'Cover Page' : 'The End Page',
      text: '',
      ...pageVisual(
        (await resolve(l.illustration ?? p.illustration)) ?? storyCover,
        storyCover,
      ),
      narration: await resolve(l.narration),
      durationMs: l.durationMs ?? 0,
      delayMs: l.delayMs ?? 0,
      timings: [],
      transition: p.transition ?? 'fade',
      transitionMs: p.transitionMs ?? 300,
      music: await music(p.music),

      effects: await effects(p.effects),
    };
  };
  return validatePublished({
    id: story.id,
    updatedAt: story.updatedAt,
    language: t.language,
    title: t.title,
    description: t.description,
    cover: storyCover,
    pages: [await bookend('cover'), ...pages, await bookend('end')],
    music: await music(doc.music),
    quiz: doc.quiz?.length
      ? doc.quiz.map((q) => ({
          question: q.question,
          answers: (q.answers ?? []).map((a) => a.text),
          correctAnswer: q.answers?.length
            ? q.answers.findIndex((a) => a.correct)
            : undefined,
          explanation: q.explanation || undefined,
        }))
      : undefined,
    access: story.access,
  });
}
