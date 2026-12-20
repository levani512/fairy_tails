import type { CollectionConfig } from 'payload';

import { protectedAccess } from './access';
import { text, media } from './fields/common';

export const audioLibrary = (
  slug: 'background-music' | 'sound-effects',
  singular: string,
  plural: string,
): CollectionConfig => ({
  slug,
  labels: { singular, plural },
  access: protectedAccess,
  admin: {
    useAsTitle: 'name',
    group: 'Audio Library',
    defaultColumns: ['name', 'audio', 'updatedAt'],
    components: {
      edit: {
        beforeDocumentControls: [
          '/src/components/AudioLibraryDelete#AudioLibraryDeleteButton',
        ],
      },
    },
  },
  fields: [
    {
      ...text('name', true),
      admin: {
        components: {
          Cell: '/src/components/AudioLibraryDelete#AudioLibraryNameCell',
        },
      },
    },
    {
      ...media('audio', true),
      filterOptions: { mimeType: { contains: 'audio/' } },
      validate: async (value: any, { req }: any) => {
        if (!value) return 'Upload an audio file.';
        const file = await req.payload.findByID({
          collection: 'media',
          id: typeof value === 'object' ? value.id : value,
          overrideAccess: true,
        });
        return file.mimeType?.startsWith('audio/') || 'Choose an audio file.';
      },
    },
  ],
});
