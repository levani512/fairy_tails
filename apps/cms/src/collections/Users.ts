import type { CollectionConfig } from 'payload';

import { protectedAccess } from './access';
import { text } from './fields/common';

export const Users: CollectionConfig = {
  slug: 'users',
  auth: true,
  admin: { useAsTitle: 'email' },
  access: protectedAccess,
  fields: [text('name')],
};
