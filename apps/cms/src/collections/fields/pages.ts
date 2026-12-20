import type { Field, ArrayField } from 'payload';
import { text, num, media, select, row } from './common';
import { music, narrationFields } from './audio';

export const storyPages: ArrayField = {
  name: 'pages',
  type: 'array',
  admin: {
    components: { RowLabel: '/src/components/PageRowLabel#PageRowLabel' },
    description:
      'Drag to reorder; use the row menu to duplicate or delete. Page IDs are stable.',
  },
  fields: [
    { ...text('name'), admin: { hidden: true } },
    row(
      [
        {
          ...media('illustration'),
          filterOptions: {
            or: [
              { mimeType: { contains: 'image/' } },
              { mimeType: { equals: 'video/mp4' } },
            ],
          },
          admin: {
            description:
              'Choose one image or video. Videos use the story cover as their fallback image.',
          },
        },
        select('transition', ['fade', 'slide', 'none']),
        num('transitionMs', 300),
      ],
      'compact-row page-heading-row',
    ),
    {
      name: 'defaultNarration',
      label: 'Default language narration',
      type: 'group',
      fields: [
        ...narrationFields(),
        { ...media('illustration'), admin: { hidden: true } },
        { ...media('video'), admin: { hidden: true } },
      ],
    },
    { ...media('video'), admin: { hidden: true } },
    { ...media('poster'), admin: { hidden: true } },
    { ...select('fit', ['contain', 'cover']), admin: { hidden: true } },
    { ...select('layout', ['below', 'overlay']), admin: { hidden: true } },
    {
      type: 'collapsible',
      label: 'Background Music',
      admin: { initCollapsed: true },
      fields: [{ ...music, label: false }],
    },
    {
      type: 'collapsible',
      label: 'Sound Effects',
      admin: { initCollapsed: true },
      fields: [
        {
          name: 'effects',
          label: false,
          type: 'array',
          fields: [
            row(
              [
                {
                  ...media('asset', true),
                  filterOptions: { mimeType: { contains: 'audio/' } },
                },
                num('atMs'),
                {
                  name: 'volume',
                  type: 'number',
                  min: 0,
                  max: 1,
                  defaultValue: 0.5,
                },
                { name: 'animation', type: 'checkbox', defaultValue: true },
                num('durationMs'),
              ],
              'compact-row sound-effects-row',
            ),
          ],
        },
      ],
    },
    {
      name: 'translations',
      label: 'Additional narration languages',
      labels: { singular: 'Language', plural: 'Languages' },
      type: 'array',
      fields: [
        select('language', ['en', 'es', 'ka']),
        ...narrationFields(),
        {
          ...media('illustration'),
          label: 'Localized illustration (optional)',
          filterOptions: {
            or: [
              { mimeType: { contains: 'image/' } },
              { mimeType: { equals: 'video/mp4' } },
            ],
          },
          admin: {
            description: 'Optional image or video override for this language.',
          },
        },
        { ...media('video'), admin: { hidden: true } },
      ],
    },
  ],
};

// Bookends use the same illustration, music and sound controls as story pages,
// with optional voice-over uploads instead of text and word synchronization.
const voiceOverFields = (): Field[] => [
  {
    ...media('narration'),
    label: 'Voice over',
    filterOptions: { mimeType: { contains: 'audio/' } },
  },
  { ...num('durationMs'), admin: { hidden: true } },
  { ...num('delayMs'), label: 'Delay Ms' },
];
export const bookend = (name: string, label: string): Field => ({
  label,
  type: 'collapsible',
  admin: { initCollapsed: true },
  fields: [
    {
      name,
      label: false,
      type: 'group',
      fields: storyPages.fields
        .filter(
          (field) =>
            !(
              'name' in field &&
              ['name', 'video', 'poster', 'fit', 'layout'].includes(field.name)
            ),
        )
        .map((field): Field => {
          if ('name' in field && field.name === 'defaultNarration')
            return {
              name: 'defaultNarration',
              label: 'Default language voice over',
              type: 'group',
              fields: voiceOverFields(),
            };
          if (field.type === 'array' && field.name === 'translations')
            return {
              ...field,
              fields: [
                select('language', ['en', 'es', 'ka']),
                ...voiceOverFields(),
                {
                  ...media('illustration'),
                  label: 'Localized illustration (optional)',
                  filterOptions: {
                    or: [
                      { mimeType: { contains: 'image/' } },
                      { mimeType: { equals: 'video/mp4' } },
                    ],
                  },
                },
              ],
            };
          return field;
        }),
    },
  ],
});
