import type { CollectionConfig, Field } from 'payload';
import { slugFromName } from '../editor-utils';

import { protectedAccess } from './access';
import { text, num, media } from './fields/common';

export const Tags: CollectionConfig = {
  slug: 'tags',
  access: protectedAccess,
  admin: { useAsTitle: 'identifier' },
  hooks: {
    beforeValidate: [
      ({ data }) => {
        if (data?.identifier) data.identifier = slugFromName(data.identifier);
        return data;
      },
    ],
  },
  fields: [
    { ...text('identifier', true), unique: true } as Field,
    { name: 'label', type: 'text', localized: true, required: true },
    media('icon'),
    { name: 'active', type: 'checkbox', defaultValue: true },
    num('order'),
  ],
};
