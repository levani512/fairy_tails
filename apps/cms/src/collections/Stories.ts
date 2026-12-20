import type { CollectionConfig } from 'payload';

import { protectedAccess } from './access';
import { text, num, media, select, row } from './fields/common';
import { music } from './fields/audio';
import { storyPages, bookend } from './fields/pages';
import { storyQuiz } from './fields/quiz';
import { storyHooks } from './storyHooks';

export const Stories: CollectionConfig = {
  slug: 'stories',
  access: protectedAccess,
  admin: {
    components: {
      beforeListTable: ['/src/components/StoryZipImport#StoryZipImport'],
      edit: {
        beforeDocumentControls: [
          '/src/components/StoryZipExport#StoryZipExport',
        ],
      },
    },
    useAsTitle: 'title',
    defaultColumns: ['title', 'status', 'updatedAt'],
  },
  versions: { maxPerDoc: 30 },
  fields: [
    {
      name: 'publicationError',
      type: 'ui',
      admin: {
        components: {
          Field: '/src/components/StoryPublicationError#StoryPublicationError',
        },
      },
    },
    {
      name: 'bulkNarration',
      type: 'ui',
      admin: {
        components: { Field: '/src/components/StoryNarration#StoryNarration' },
      },
    },
    { ...text('name', true), admin: { hidden: true } },
    row([
      { ...text('title'), label: 'Default Title' },
      {
        name: 'slug',
        type: 'text',
        required: true,
        unique: true,
        admin: { components: { Field: '/src/components/SlugField#SlugField' } },
      },
      {
        ...select('defaultLanguage', ['en', 'es', 'ka']),
        label: 'Default Language',
      },
    ]),
    { name: 'description', label: 'Default Description', type: 'textarea' },
    row([
      {
        ...media('defaultCover'),
        label: 'Default Cover',
        admin: {
          description:
            'Optional when Cover Page has an image: that illustration is used automatically. For a video Cover Page, select a cover image here.',
        },
      },
      {
        ...media('defaultThumbnail'),
        label: 'Default Thumbnail',
        filterOptions: { mimeType: { contains: 'image/' } },
        admin: {
          description: 'Image for story cards. If empty, the cover is used.',
        },
      },
    ]),
    row([
      {
        ...select('status', ['draft', 'published', 'archived']),
        admin: {
          components: {
            Error:
              '/src/components/StoryPublicationError#StoryPublicationError',
          },
        },
      },
      {
        name: 'publishedAt',
        type: 'date',
        admin: {
          date: { pickerAppearance: 'dayAndTime' },
          description: 'Editorial date only; Status controls publication.',
        },
      },
      num('minAge', 2),
      num('maxAge', 6),
      select('access', ['free', 'premium']),
    ]),
    row([
      {
        name: 'categories',
        type: 'relationship',
        relationTo: 'categories',
        hasMany: true,
        admin: { description: 'Choose all categories this story belongs to.' },
      },
      {
        name: 'characters',
        type: 'relationship',
        relationTo: 'characters',
        hasMany: true,
        admin: {
          description: 'Choose every character featured in this story.',
        },
      },
    ]),
    {
      name: 'tags',
      type: 'relationship',
      relationTo: 'tags',
      hasMany: true,
      admin: { components: { Field: '/src/components/TagsField#TagsField' } },
    },
    {
      name: 'translations',
      label: 'Additional languages',
      labels: { singular: 'Language', plural: 'Languages' },
      type: 'array',
      admin: {
        description:
          'Add another language with its own title, description, cover and thumbnail.',
      },
      fields: [
        row([select('language', ['en', 'es', 'ka']), text('title')]),
        { name: 'description', type: 'textarea' },
        row([
          media('cover'),
          {
            ...media('thumbnail'),
            filterOptions: { mimeType: { contains: 'image/' } },
            admin: { description: 'Optional thumbnail for this language.' },
          },
        ]),
      ],
    },
    music,

    bookend('coverPage', 'Cover Page'),
    storyPages,
    bookend('endPage', 'The End Page'),
    storyQuiz,
    {
      name: 'previewHelp',
      type: 'ui',
      admin: {
        components: { Field: '/src/components/PreviewLink#PreviewLink' },
      },
    },
  ],
  hooks: storyHooks,
};
