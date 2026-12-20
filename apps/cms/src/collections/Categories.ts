import type { CollectionConfig } from 'payload';

import { protectedAccess } from './access';
import { text, num } from './fields/common';

export const Categories: CollectionConfig = {
  slug: 'categories',
  access: protectedAccess,
  admin: { useAsTitle: 'name', defaultColumns: ['name', 'active', 'order'] },
  fields: [
    text('name', true),
    { name: 'active', type: 'checkbox', defaultValue: true },
    num('order'),
  ],
};
