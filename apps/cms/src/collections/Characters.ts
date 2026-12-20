import type { CollectionConfig } from 'payload';

import { protectedAccess } from './access';
import { text, num, media } from './fields/common';

export const Characters: CollectionConfig = {
  slug: 'characters',
  access: protectedAccess,
  admin: { useAsTitle: 'name', defaultColumns: ['name', 'image', 'active'] },
  fields: [
    text('name', true),
    {
      ...media('image', true),
      filterOptions: { mimeType: { contains: 'image/' } },
      validate: async (value: any, { req }: any) => {
        if (!value) return 'Choose a character image.';
        const image = await req.payload.findByID({
          collection: 'media',
          id: typeof value === 'object' ? value.id : value,
          overrideAccess: true,
        });
        return (
          image.mimeType?.startsWith('image/') ||
          'Choose an image, not a video or audio file.'
        );
      },
    },
    { name: 'active', type: 'checkbox', defaultValue: true },
    num('order'),
  ],
};
