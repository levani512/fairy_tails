import type { Field } from 'payload';
import { Users } from './collections/Users';
import { Media } from './collections/Media';
import { Tags } from './collections/Tags';
import { BackgroundMusic } from './collections/BackgroundMusic';
import { SoundEffects } from './collections/SoundEffects';
import { Categories } from './collections/Categories';
import { Characters } from './collections/Characters';
import { Stories } from './collections/Stories';
import { Homes } from './collections/Homes';

export {
  Users,
  Media,
  Tags,
  BackgroundMusic,
  SoundEffects,
  Categories,
  Characters,
  Stories,
  Homes,
};

// Apply to every media relationship, including nested page and language fields.
function directMediaUploads(fields: Field[]) {
  for (const field of fields) {
    if (field.type === 'upload' && field.relationTo === 'media') {
      field.admin = {
        ...field.admin,
        allowCreate: false,
        className: [field.admin?.className, 'direct-media-upload']
          .filter(Boolean)
          .join(' '),
        components: {
          ...field.admin?.components,
          beforeInput: ['/src/components/MediaBrowse#MediaBrowse'],
        },
      };
    }
    if ('fields' in field) directMediaUploads(field.fields);
  }
}
for (const collection of [
  Media,
  Tags,
  Characters,
  Stories,
  Homes,
  BackgroundMusic,
  SoundEffects,
])
  directMediaUploads(collection.fields);
