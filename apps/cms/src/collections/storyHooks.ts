import type { CollectionConfig } from 'payload';
import { ValidationError } from 'payload';
import { toStory } from '../content';
import { refreshNarrationDurations } from '../narration-duration';
import { validatePublished } from '../../../../packages/shared/src/index';
import { publicationDate } from '../editor-utils';
import { normalizePageVisuals } from '../page-visual';
import { removeStoryFromHomes } from '../story-delete';
import {
  normalizePageNarration,
  pageNarrationLanguages,
} from '../page-narration';
import {
  normalizeStoryMetadata,
  storyMetadataLanguages,
} from '../story-metadata';

export const storyHooks: NonNullable<CollectionConfig['hooks']> = {
  beforeDelete: [removeStoryFromHomes],
  beforeValidate: [
    async ({ data, originalDoc }) => {
      if (data) {
        const merged = normalizeStoryMetadata({ ...originalDoc, ...data });
        data.name =
          merged.title?.trim() ||
          merged.name ||
          merged.slug ||
          'Untitled story';
        data.pages?.forEach((page: { name?: string }, index: number) => {
          if (!page.name?.trim()) page.name = `page_${index + 1}`;
        });
      }
      return data;
    },
  ],
  afterRead: [
    ({ doc }) =>
      normalizePageNarration(normalizePageVisuals(normalizeStoryMetadata(doc))),
  ],
  beforeChange: [
    async ({ data, originalDoc, req }) => {
      const merged = normalizePageNarration(
        normalizeStoryMetadata({ ...originalDoc, ...data }),
      );
      await refreshNarrationDurations(merged, req);
      for (const key of [
        'coverPage',
        'endPage',
        'defaultLanguage',
        'title',
        'description',
        'defaultCover',
        'defaultThumbnail',
        'translations',
        'pages',
      ])
        data[key] = merged[key];
      const invalid = (path: string, message: string): never => {
        const error = new ValidationError({
          collection: 'stories',
          errors: [{ path, message }],
          req,
        });
        // Payload displays the top-level message in the save toast separately
        // from the field error. Keep the actionable reason in both places.
        error.message = message;
        throw error;
      };
      if (merged.minAge > merged.maxAge)
        invalid('minAge', 'Minimum age must not exceed maximum age');
      if (
        new Set(storyMetadataLanguages(merged).map((t: any) => t.language))
          .size !== storyMetadataLanguages(merged).length
      )
        invalid('translations', 'Each story language may appear only once.');
      const languagePages = [
        { page: merged.coverPage, path: 'coverPage', label: 'Cover Page' },
        ...(merged.pages ?? []).map((page: any, index: number) => ({
          page,
          path: `pages.${index}`,
          label: `Page ${index + 1}`,
        })),
        { page: merged.endPage, path: 'endPage', label: 'The End Page' },
      ];
      for (const { page, path, label } of languagePages) {
        if (!page) continue;
        if (
          new Set(
            pageNarrationLanguages(page, merged.defaultLanguage).map(
              (t: any) => t.language,
            ),
          ).size !== pageNarrationLanguages(page, merged.defaultLanguage).length
        )
          invalid(`${path}.translations`, `${label}: duplicate language rows.`);
      }
      data.updatedAt = new Date(
        Math.max(Date.now(), Date.parse(originalDoc?.updatedAt ?? '') + 1 || 0),
      ).toISOString();
      merged.updatedAt = data.updatedAt;
      data.publishedAt = publicationDate(
        merged.status,
        data.publishedAt,
        originalDoc?.publishedAt,
        data.updatedAt,
      );
      if (merged.status === 'published') {
        try {
          const story = await toStory(merged, req.payload, true);
          if (!Object.keys(story.translations).length)
            throw new Error(
              'No complete story language. Every page needs text, ready narration and valid timings.',
            );
          for (const t of storyMetadataLanguages(merged)) {
            const m = story.translations[t.language as 'en'];
            if (!m)
              throw new Error(
                `Language ${t.language} is incomplete. Check every page and media processing status.`,
              );
            validatePublished(m.manifest);
          }
        } catch (error) {
          invalid(
            'status',
            `Cannot publish yet. ${error instanceof Error ? error.message : String(error)} ${originalDoc?.status === 'published' ? 'Saving as Draft removes this story from the lobby.' : 'Choose Draft to save unfinished work.'}`,
          );
        }
      }
      return data;
    },
  ],
};
