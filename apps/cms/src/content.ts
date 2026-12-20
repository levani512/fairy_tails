import type { Payload } from 'payload';
import { z } from 'zod';
import { normalizePageNarration } from './page-narration';
import {
  normalizeStoryMetadata,
  storyMetadataLanguages,
} from './story-metadata';
import { type Story, type Language } from '../../../packages/shared/src/index';
import type { Story as PayloadStory } from './payload-types';
import { storyMedia } from './content/media';
import { storySummary } from './content/summary';
import { storyManifest } from './content/manifest';

export { toHome } from './content/summary';
export { deliveryManifest } from './content/delivery';

export async function toStory(
  input: unknown,
  payload: Payload,
  strict = false,
): Promise<Story> {
  const doc: PayloadStory = normalizePageNarration(
    normalizeStoryMetadata(input),
  );

  const media = storyMedia(payload);
  const { resolve } = media;
  const story = storySummary(doc);
  const problems: string[] = [];
  for (const t of storyMetadataLanguages(doc)) {
    try {
      if (!t.title?.trim() || !t.description?.trim())
        throw new Error('Add a title and description.');
      const explicitCover = t.cover ?? doc.defaultCover;
      const storyCover = await resolve(
        explicitCover ?? doc.coverPage?.illustration,
      );
      if (!storyCover)
        throw new Error('Add a Default Cover or a Cover Page illustration.');
      if (!storyCover.mime.startsWith('image/'))
        throw new Error(
          'Add a Default Cover image when the Cover Page illustration is a video.',
        );
      if (!storyCover.ready)
        throw new Error(
          'The cover image is still processing. Wait a moment and save again.',
        );

      const manifest = await storyManifest(
        doc,
        story,
        t,
        storyCover,
        payload,
        media,
      );

      const thumbnail =
        (await resolve(t.thumbnail ?? doc.defaultThumbnail)) ?? storyCover;
      if (!thumbnail.ready || !thumbnail.mime.startsWith('image/'))
        throw new Error('Thumbnail must be a ready image.');
      story.translations[t.language as Language] = {
        title: t.title,
        description: t.description,
        cover: storyCover,
        thumbnail,
        manifest,
      };
    } catch (error) {
      // Incomplete languages are hidden unless the editor requested validation.
      if (strict)
        problems.push(`Language ${t.language}: ${publicationMessage(error)}`);
    }
  }
  if (problems.length) throw new Error(problems.join('\n'));
  return story;
}

function publicationMessage(error: unknown): string {
  if (!(error instanceof z.ZodError))
    return error instanceof Error ? error.message : String(error);

  return error.issues
    .map(({ path, message }) => {
      const field =
        path[0] === 'pages' && typeof path[1] === 'number'
          ? `Page ${path[1] + 1}: ${path.slice(2).join('.')}`
          : path.join('.');
      return `${field}: ${message}`;
    })
    .join('; ');
}
