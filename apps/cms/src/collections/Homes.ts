import type { CollectionConfig } from 'payload';

import { protectedAccess } from './access';
import { text, num } from './fields/common';

export const Homes: CollectionConfig = {
  slug: 'homes',
  access: protectedAccess,
  admin: { useAsTitle: 'name' },
  fields: [
    {
      name: 'catalogMatrix',
      type: 'ui',
      admin: { components: { Field: '/src/components/HomeMatrix#HomeMatrix' } },
    },
    text('name', true),
    { name: 'active', type: 'checkbox', defaultValue: true },
    {
      name: 'countries',
      type: 'text',
      hasMany: true,
      admin: {
        description:
          'ISO country codes, e.g. US, ES. Empty for global fallback.',
      },
    },
    {
      name: 'channels',
      type: 'select',
      hasMany: true,
      options: ['web', 'mobile', 'unity'],
      defaultValue: ['web', 'mobile', 'unity'],
    },
    { name: 'fallback', type: 'checkbox' },
    num('priority'),
    {
      name: 'include',
      type: 'relationship',
      relationTo: 'stories',
      hasMany: true,
    },
    {
      name: 'exclude',
      type: 'relationship',
      relationTo: 'stories',
      hasMany: true,
    },
    {
      name: 'entries',
      type: 'array',
      fields: [
        {
          name: 'story',
          type: 'relationship',
          relationTo: 'stories',
          required: true,
        },
        { name: 'access', type: 'select', options: ['free', 'premium'] },
        { name: 'featured', type: 'checkbox' },
        num('order'),
      ],
    },
  ],
};
