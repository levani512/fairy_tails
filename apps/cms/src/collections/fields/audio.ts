import type { Field } from 'payload';

import { num, media, row } from './common';

export const music = {
  name: 'music',
  label: 'Background Music',
  type: 'group',
  fields: [
    row(
      [
        {
          ...media('asset'),
          filterOptions: { mimeType: { contains: 'audio/' } },
        },
        { name: 'volume', type: 'number', min: 0, max: 1, defaultValue: 0.2 },
        { name: 'loop', type: 'checkbox', defaultValue: true },
        {
          name: 'duck',
          label: 'Lower music during narration',
          type: 'checkbox',
          defaultValue: true,
        },
        {
          ...num('fadeMs', 400),
          label: 'Fade Duration',
          admin: {
            components: {
              Field: '/src/components/FadeDurationField#FadeDurationField',
            },
          },
        },
      ],
      'compact-row music-row',
    ),
  ],
} satisfies Field;
export const narrationFields = (): Field[] => [
  { name: 'text', label: 'Narration text', type: 'textarea' },
  row(
    [
      {
        name: 'voiceId',
        type: 'text',
        admin: {
          components: {
            Field: '/src/components/NarrationWorkflow#NarrationVoice',
          },
        },
      },
      {
        ...media('narration'),
        label: 'Narration audio',
        filterOptions: { mimeType: { contains: 'audio/' } },
      },
      {
        name: 'syncNarration',
        type: 'ui',
        admin: {
          components: {
            Field: '/src/components/NarrationWorkflow#NarrationSync',
          },
        },
      },
    ],
    'compact-row narration-media-row',
  ),
  { ...num('durationMs'), admin: { hidden: true, readOnly: true } },
  { ...num('delayMs'), admin: { hidden: true } },
  { name: 'syncState', type: 'json', admin: { hidden: true } },
  {
    name: 'timings',
    type: 'json',
    admin: {
      components: { Field: '/src/components/TimingEditor#TimingEditor' },
      description: 'Import or edit word timings for this narration.',
    },
  },
];
